import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.resolve(__dirname, '../../../video/package.json'));
const { chromium } = require('playwright');

const PDF_OUT = path.join(__dirname, 'CluBar-Pitch-Deck.pdf');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const full = path.join(__dirname, rel);
  if (!full.startsWith(__dirname) || !fs.existsSync(full)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(full).pipe(res);
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { port } = server.address();

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle', timeout: 25000 }).catch(() => {});
await page.waitForTimeout(1500);
// Resize all Chart.js instances inside print layout before PDF snapshot so columns stay strictly 50/50
await page.emulateMedia({ media: 'print' });
await page.evaluate(() => {
  if (window.Chart && window.Chart.instances) {
    Object.values(window.Chart.instances).forEach((ch) => ch.resize());
  }
});
await page.waitForTimeout(400);

// Explicitly force horizontal 16:9 (1280px x 720px = 13.3333in x 7.5in) without CSS rotation
await page.pdf({
  path: PDF_OUT,
  width: '13.3333in',
  height: '7.5in',
  landscape: false,
  preferCSSPageSize: false,
  printBackground: true,
  margin: { top: '0', right: '0', bottom: '0', left: '0' },
});

await browser.close();
server.closeAllConnections?.();
server.close();

const buf = fs.readFileSync(PDF_OUT);
const latin = buf.toString('latin1');
const pages = (latin.match(/\/Type\s*\/Page\b/g) || []).length;
const mediaBox = (latin.match(/\/MediaBox\s*\[[^\]]+\]/) || ['unknown'])[0];
const hasRotate = /\/Rotate\s+[1-9]/.test(latin);
console.log(JSON.stringify({ pdfPath: PDF_OUT, bytes: buf.length, pages, mediaBox, hasRotate }));
process.exit(0);
