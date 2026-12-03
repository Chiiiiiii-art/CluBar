// Writes sfx/cues/v6-cues.json from STUDENT_SFX / OFFICER_SFX / BOOKEND_SFX (beats-*.tsx).
// Until those exports exist, falls back to a provisional sheet built from copy.ts beat starts.
// Usage (from video/): node scripts/export-sfx-cues.mjs
import { build } from 'esbuild';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const dir = mkdtempSync(join(tmpdir(), 'sfxcues-'));

const load = async (contents) => {
  const out = join(dir, `m${Math.random().toString(36).slice(2)}.mjs`);
  await build({
    stdin: { contents, resolveDir: join(root, 'src/v6'), loader: 'ts' },
    bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'silent',
    jsx: 'automatic', loader: { '.png': 'empty', '.jpg': 'empty', '.css': 'empty', '.woff2': 'empty' },
  });
  return import(pathToFileURL(out).href);
};

const { BEATS, V6_TOTAL, beatStart } = await load(`export * from './copy';`);
let cues = [];
let source = 'exports';
try {
  const m = await load(`
    export { STUDENT_SFX } from './beats-student';
    export { OFFICER_SFX } from './beats-officer';
    export { BOOKEND_SFX } from './beats-bookends';`);
  for (const k of ['STUDENT_SFX', 'OFFICER_SFX', 'BOOKEND_SFX']) {
    if (!m[k]) throw new Error(`${k} missing`);
    cues.push(...m[k]);
  }
} catch (e) {
  source = `provisional (${String(e.message).split('\n')[0]})`;
  const s = beatStart;
  cues = [
    ...BEATS.slice(1).map((b) => ({ t: s(b.id), kind: 'whoosh', dur: 0.4 })),
    { t: s('open') + 0.6, kind: 'pop', pan: 0 },
    { t: s('s-who') + 0.5, kind: 'land', pan: -0.3 },
    { t: s('s-before') + 3.0, kind: 'stamp', pan: 0.3 },
    { t: s('s-now1') + 0.8, kind: 'typing', dur: 1.6, n: 14 },
    { t: s('s-now1') + 2.6, kind: 'click', pan: 0.4 },
    { t: s('s-ai') + 0.4, kind: 'scan', dur: 1.4 },
    { t: s('s-ai') + 2.2, kind: 'pop', i: 0, pan: -0.4 },
    { t: s('s-ai') + 2.5, kind: 'pop', i: 1, pan: 0 },
    { t: s('s-ai') + 2.8, kind: 'pop', i: 2, pan: 0.4 },
    { t: s('s-rsvp') + 1.0, kind: 'click', pan: 0.3 },
    { t: s('s-rsvp') + 1.4, kind: 'chime' },
    { t: s('s-compare') + 0.3, kind: 'paper', pan: -0.5 },
    { t: s('s-compare') + 0.6, kind: 'land', pan: 0.5 },
    { t: s('o-who') + 0.5, kind: 'land', pan: 0.3 },
    { t: s('o-before') + 1.0, kind: 'draw', dur: 0.6, pan: -0.4 },
    { t: s('o-before') + 2.0, kind: 'draw', dur: 0.6, pan: 0.4 },
    { t: s('o-box1') + 1.0, kind: 'tick', i: 0, pan: -0.3 },
    { t: s('o-box2') + 1.0, kind: 'tick', i: 1, pan: 0 },
    { t: s('o-box3') + 0.5, kind: 'scan', dur: 1.4 },
    { t: s('o-box3') + 2.2, kind: 'tick', i: 2, pan: 0.3 },
    { t: s('o-compare') + 0.3, kind: 'paper', pan: -0.5 },
    { t: s('o-compare') + 0.6, kind: 'land', pan: 0.5 },
    { t: s('close'), kind: 'hero' },
    { t: s('end') + 0.6, kind: 'chime' },
  ];
}
cues.sort((a, b) => a.t - b.t);
writeFileSync(join(root, 'sfx/cues/v6-cues.json'), JSON.stringify(cues, null, 1) + '\n');
rmSync(dir, { recursive: true, force: true });
console.log(`v6-cues.json: ${cues.length} cues from ${source}; total ${V6_TOTAL}s`);
