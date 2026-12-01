// R1 語意探索錄影 → video/public/rec/r1/*.jpg + manifest.json；兩次 /api/discover/query 回應存 plan/scout/r1-discover-response.json。
// 只讀、未登入。用法：cd video && node scripts/rec-r1.mjs
// 社團動態前三張不是「創遊社、美術社、創遊社」時以代碼 2 結束（不要自己換查詢句）。
import { writeFileSync } from 'node:fs';
import { openBrowser, recorder, BASE, H } from './rec-lib.mjs';

const QUERY = '想認識會畫畫的人一起做遊戲';
const { browser, ctx, page } = await openBrowser();
await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500); // hydrate
const R = await recorder(ctx, page, 'r1');
const discover = () => page.waitForResponse((r) => r.url().includes('/api/discover/query'), { timeout: 150000 });

await R.hold(2.0);
const search = page.getByRole('searchbox', { name: '用一句話搜尋社團或活動' });
await R.mark('searchbox', search);
await R.click('searchbox', search, 0.8);
await R.hold(0.3);
await R.type(QUERY);
if ((await search.inputValue()) !== QUERY) throw new Error('input mismatch（React onChange 沒觸發？）');
await R.hold(0.4);

const searchBtn = page.getByRole('button', { name: '搜尋', exact: true });
await R.mark('searchButton', searchBtn);
const r1 = discover();
await R.click('searchButton', searchBtn, 0.5);
R.log('waitStart');
const stream = await R.until(r1.then((r) => r.json()));
R.log('streamResult');
await R.hold(0.6);
// 結果卡在第一屏下緣之外：平滑捲到「已選條件」列靠上，三張卡整張入鏡。
const chips = page.getByText('已選條件', { exact: false }).first();
const chipsTop = await chips.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
// 「已選條件」列捲到頁首下方，前兩張卡不論並排或上下排都完整入鏡
await R.scrollTo(Math.max(0, chipsTop - 90), 0.8);
const cards = page.locator('article');
const nCards = Math.min(3, await cards.count());
for (let i = 0; i < nCards; i++) await R.mark(`streamCard${i}`, cards.nth(i));
await R.mark('chips', chips);
// 成片只用前兩張卡（創遊社、美術社）。結果欄位用 CSS 多欄，卡片數與高度不同時會並排或上下排，兩種 Act2 都處理
const [c0, c1] = [await R.box(cards.nth(0)), nCards > 1 ? await R.box(cards.nth(1)) : null];
const sideBySide = !!c1 && Math.abs(c0.y - c1.y) < 4 && c1.x > c0.x;
const bothVisible = !!c1 && [c0, c1].every((c) => c.y >= 64 && c.y + c.height <= H);
await R.hold(4.0);

const evTab = page.getByRole('tab', { name: '近期活動' });
// 結果捲到頁首下方後分頁鈕在畫面外：先慢慢捲回讓分頁鈕入鏡（這段成片不用，Shot2 停格、Shot3 從游標移動開始）
R.log('scrollBack');
await R.scrollTo(Math.max(0, (await evTab.evaluate((el) => el.getBoundingClientRect().top + window.scrollY)) - 120), 0.8);
await R.hold(0.3);
await R.mark('eventsTab', evTab);
const r2 = discover();
await R.click('eventsTab', evTab, 0.7);
R.log('waitStart2');
const evs = await R.until(r2.then((r) => r.json()));
R.log('eventsResult');
await R.hold(0.8);
// 慢慢捲到整張美術社活動卡完整入鏡（照片、推薦理由、標籤、標題）
const artCard = page.locator('article, a').filter({ hasText: '水彩速寫' }).first();
const cardTop = await artCard.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
const cardH = (await R.box(artCard)).height;
await R.scrollTo(cardTop - Math.max(24, (H - cardH) / 2), 1.6);
await R.hold(0.4);
await R.mark('artEventCard', artCard);
const b = await R.box(artCard);
await R.moveTo(b.x + b.width * 0.7, b.y + b.height * 0.45, 1.4);
await R.hold(3.0);
R.log('end');

const clubOf = (it) => it.club ?? it.event?.club ?? it.post?.club ?? {};
const top = (j) => (j?.items ?? []).slice(0, 4).map((it) => `${clubOf(it).slug} | ${clubOf(it).name} | ${it.headline ?? it.title ?? ''}`);
const check = { stream: top(stream), events: top(evs) };
const okOrder = ['ncu-gamedev', 'ncu-art', 'ncu-gamedev'].every((s, i) => check.stream[i]?.startsWith(s + ' '));
// 成片只放大前兩張卡：標題與推薦理由不可有沒有來源的數字（例如 seed 示範文的「四成」「40%」）
const NUM = /[0-9０-９%％]|[一二三四五六七八九十半]成/;
const firstTwoClean = (stream?.items ?? []).slice(0, 2).every((it) => !NUM.test(`${it.headline ?? ''}${it.reason ?? ''}`));
check.firstTwoClean = firstTwoClean;
check.sideBySide = sideBySide;
check.bothVisible = bothVisible;
// 向量路徑證據：兩次 /api/discover/query 的完整回應
writeFileSync(new URL('../plan/scout/r1-discover-response.json', import.meta.url), JSON.stringify({ query: QUERY, recordedAt: new Date().toISOString(), stream, events: evs }, null, 1));
const stat = R.save({ query: QUERY, okOrder, check });
console.log(JSON.stringify(check, null, 1), '\norder ok:', okOrder, JSON.stringify(stat));
await browser.close();
if (!okOrder || !firstTwoClean || !bothVisible) process.exitCode = 2;
