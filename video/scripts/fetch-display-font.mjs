// 下載品牌大標字 Chiron GoRound TC（只含影片用到的字），存成 public/fonts/chiron-goround-tc.woff2
// 改了文案後重跑：node scripts/fetch-display-font.mjs
// 注意：字數多時 Google 會忽略 text= 回整套（27 MB）。那時改用本機子集：python -m fontTools.subset <整套.woff2> --text-file=<字表> --flavor=woff2（需 brotli）
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
const files = ['src/v6', 'src/v8', 'src/components'].flatMap((d) => readdirSync(d).map((f) => `${d}/${f}`)).concat('src/v6/copy.ts', 'src/v7/copy.ts');
const chars = new Set();
for (const f of files) for (const c of readFileSync(f, 'utf8')) if (c.codePointAt(0) > 32) chars.add(c);
for (let i = 33; i < 127; i++) chars.add(String.fromCharCode(i));
const text = encodeURIComponent([...chars].join(''));
const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Chiron+GoRound+TC:wght@700&text=${text}`, { headers: { 'User-Agent': 'Mozilla/5.0 Chrome/120' } })).text();
const url = css.match(/url\((https:[^)]+)\)/)?.[1];
if (!url) throw new Error('no font url in css:\n' + css);
mkdirSync('public/fonts', { recursive: true });
writeFileSync('public/fonts/chiron-goround-tc.woff2', Buffer.from(await (await fetch(url)).arrayBuffer()));
console.log('chars', chars.size);
