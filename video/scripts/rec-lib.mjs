// 錄影共用：Playwright 開頁 → 逐格 Page.captureScreenshot(scale 2) → public/rec/<name>/*.jpg + manifest.json
//
// 為什麼逐格：headless 的 CDP screencast 只給 CSS 尺寸（1280×800），拿不到 2 倍像素。
// 每擷取一格虛擬時間前進 1/30 秒；打字、游標移動、捲動都按虛擬時間逐格推進，
// CSS 動畫用 Animation.setPlaybackRate 放慢到大致同步（React 計時器不受影響）。
// 等 AI 回應時也持續擷取，成片會剪短等待，所以那段虛擬時間長短不重要。
import { createHash } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { launch, BASE, login } from '../plan/scout/common.mjs';

export { BASE, login };
export const FPS = 30;
export const W = 1280, H = 800;
// 只影響錄影畫面：隱藏 Next.js dev 指示器（不改產品程式）。
const HIDE_DEV = `nextjs-portal, [data-nextjs-toast], [data-next-badge-root] { display: none !important; }`;

export async function openBrowser({ w = W, h = H } = {}) {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, locale: 'zh-TW' });
  await ctx.addInitScript((css) => {
    const add = () => { const s = document.createElement('style'); s.textContent = css; document.documentElement.appendChild(s); };
    if (document.documentElement) add(); else document.addEventListener('DOMContentLoaded', add);
  }, HIDE_DEV);
  const page = await ctx.newPage();
  return { browser, ctx, page };
}

export async function recorder(ctx, page, name, { start = { x: 900, y: 720 }, w = W, h = H } = {}) {
  const OUT = new URL(`../public/rec/${name}/`, import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.25 });

  const frames = [], events = [], files = new Map();
  const vt = () => frames.length / FPS;
  let scrollY = await page.evaluate(() => window.scrollY); // CDP clip 用文件座標，捲動後要跟著位移

  async function shot() {
    // 頁面插入元素（例如「卡位成功！」提示列）時瀏覽器會自動調整捲動位置，每格重讀，避免 clip 錯位
    scrollY = await page.evaluate(() => window.scrollY);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92, clip: { x: 0, y: scrollY, width: w, height: h, scale: 2 } });
    const hs = createHash('sha1').update(data).digest('hex');
    if (!files.has(hs)) { const f = `f${String(files.size).padStart(4, '0')}.jpg`; files.set(hs, f); writeFileSync(OUT + f, Buffer.from(data, 'base64')); }
    frames.push(files.get(hs));
  }
  const hold = async (sec) => { for (let i = Math.round(sec * FPS); i > 0; i--) await shot(); };
  async function until(promise) { let done = false; const p = promise.then((v) => { done = true; return v; }, (e) => { done = true; throw e; }); p.catch(() => {}); while (!done) await shot(); return p; }
  const log = (type, extra = {}) => events.push({ t: vt(), type, ...extra });

  let mouse = { ...start };
  await page.mouse.move(mouse.x, mouse.y); log('move', { ...mouse });
  async function moveTo(x, y, sec = 0.6) {
    const from = { ...mouse }, n = Math.max(1, Math.round(sec * FPS));
    for (let i = 1; i <= n; i++) {
      const k = i / n, e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      mouse = { x: from.x + (x - from.x) * e, y: from.y + (y - from.y) * e };
      await page.mouse.move(mouse.x, mouse.y); log('move', { ...mouse }); await shot();
    }
  }
  const box = async (loc) => { const b = await loc.boundingBox(); return b && { x: b.x, y: b.y, width: b.width, height: b.height }; };
  async function click(name, loc, sec = 0.6, at = [0.5, 0.5]) {
    const b = await box(loc);
    await moveTo(b.x + b.width * at[0], b.y + b.height * at[1], sec);
    log('click', { name, x: mouse.x, y: mouse.y, box: b });
    await page.mouse.down(); await shot(); await page.mouse.up();
  }
  const mark = async (name, loc) => log('box', { name, box: await box(loc), scrollY });
  /** 平滑捲到文件座標 y（ease-out），每格擷取 */
  async function scrollTo(y, sec = 1.0) {
    const from = scrollY, n = Math.max(1, Math.round(sec * FPS));
    for (let i = 1; i <= n; i++) {
      const k = i / n, e = 1 - (1 - k) ** 3;
      scrollY = await page.evaluate((v) => { scrollTo(0, v); return window.scrollY; }, from + (y - from) * e);
      // 游標在視窗座標不動，但頁面 hover 會變，重送一次位置
      await page.mouse.move(mouse.x, mouse.y);
      await shot();
    }
    log('scrolled', { scrollY });
  }
  /** 逐字輸入（每字 perChar 秒），觸發 React onChange */
  async function type(text, perChar = 0.12) {
    log('typeStart');
    for (const ch of text) { await page.keyboard.type(ch); await hold(perChar); }
    log('typeEnd');
  }
  function save(extra = {}) {
    writeFileSync(OUT + 'manifest.json', JSON.stringify({ fps: FPS, viewport: { width: w, height: h, dpr: 2 }, ...extra, frames, events }, null, 1));
    return { frames: frames.length, unique: files.size, sec: +vt().toFixed(1) };
  }
  return { shot, hold, until, log, moveTo, click, mark, scrollTo, type, save, vt, box, get scrollY() { return scrollY; } };
}
