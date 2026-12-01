// Scout: list visible club names (first viewport and whole page) that are NOT 創遊社/美術社.
import { launch, BASE } from './common.mjs';
const ok = /創遊社|遊戲創作社|松風美術/;
const b = await launch(); const page = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
for (const path of ['/', '/clubs/ncu-gamedev', '/clubs/ncu-art', '/e/ncu-art-01']) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
  const names = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && /社|學會|服務團/.test(e.textContent) && e.textContent.length < 40)
    .map(e => ({ t: e.textContent.trim(), y: Math.round(e.getBoundingClientRect().top + scrollY) })));
  const bad = names.filter(n => /(社|學生分會|服務團)$/.test(n.t) || /中央大學.+社|中大.+社/.test(n.t)).filter(n => !ok.test(n.t));
  console.log(path, JSON.stringify([...new Map(bad.map(n => [n.t, n.y])).entries()].slice(0, 15)));
}
await b.close();
