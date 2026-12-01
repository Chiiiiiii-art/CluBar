// Scout: homepage layout + semantic search. Read-only (no writes).
import { launch, BASE, OUT } from './common.mjs';
const queries = process.argv.slice(2).length ? process.argv.slice(2) : [
  '不用經驗、想學畫畫的活動',
  '想做遊戲但沒寫過程式',
  '下課後想畫畫放鬆',
  '零基礎做遊戲',
  '想認識會畫畫的人一起做遊戲',
];
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'zh-TW' });
const page = await ctx.newPage();
await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.screenshot({ path: OUT + 'home-1920.png' });
await page.screenshot({ path: OUT + 'home-1920-full.png', fullPage: true });
const p2 = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-TW' })).newPage();
await p2.goto(BASE + '/', { waitUntil: 'networkidle' });
await p2.screenshot({ path: OUT + 'home-1440.png' });
const results = [];
for (const [i, q] of queries.entries()) for (const tab of ['stream', 'events']) {
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500); // let React hydrate before typing
  if (tab === 'events') { await page.getByRole('tab', { name: '近期活動' }).click(); await page.waitForTimeout(1500); }
  const box = page.getByRole('searchbox', { name: '用一句話搜尋社團或活動' });
  await box.click(); await box.pressSequentially(q, { delay: 15 }); // fill() does not trigger React onChange here
  const t0 = Date.now();
  const [resp] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/api/discover/query'), { timeout: 90000 }),
    page.getByRole('button', { name: '搜尋', exact: true }).click(),
  ]);
  const ms = Date.now() - t0;
  if (await box.inputValue() !== q) console.error('input mismatch', q);
  const json = await resp.json().catch(() => null);
  if (i === 0 && tab === 'events') console.error(JSON.stringify(json?.items?.[0])?.slice(0, 600));
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT + `search-${i + 1}-${tab}.png` });
  const items = (json?.items ?? []).slice(0, 6).map((it) => {
    const c = it.club ?? it.event?.club ?? it.post?.club ?? {};
    return `${c.slug ?? c.name ?? '?'} | ${it.title ?? it.headline ?? it.event?.title ?? it.post?.headline ?? it.kind ?? ''} | ${it.reason ?? ''}`;
  });
  results.push({ q, tab, ms, status: resp.status(), degraded: json?.degraded, warn: json?.warning_message, items, keys: json?.items?.[0] ? Object.keys(json.items[0]) : [] });
}
console.log(JSON.stringify(results, null, 2));
await browser.close();
