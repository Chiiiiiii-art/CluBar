// Writes sfx/cues/v7-cues.json from V7_CUES (src/v7/copy.ts). Usage (from video/): node scripts/export-v7-cues.mjs
import { build } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const out = join(mkdtempSync(join(tmpdir(), 'v7cues-')), 'm.mjs');
await build({ entryPoints: [join(root, 'src/v7/copy.ts')], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'silent' });
const { V7_CUES, V7_TOTAL } = await import(pathToFileURL(out).href);
writeFileSync(join(root, 'sfx/cues/v7-cues.json'), JSON.stringify({ total: V7_TOTAL, cues: V7_CUES }, null, 1));
console.log(`v7-cues.json: ${V7_CUES.length} cues, total ${V7_TOTAL}s`);
