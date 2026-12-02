// v6 學生段錄影（手機 390×844）→ video/public/rec/v6-student/*.jpg + manifest.json
// 流程：首頁搜「想學畫畫，但完全沒基礎」→ 第一張卡 → 貼文 → 活動頁 ncu-art-01 → 卡位 → 已卡位 → 取消卡位還原。
// 第一張卡不是美術社、或推薦理由不含「零基礎」時以代碼 2 結束（不要換查詢句，重跑即可）。
// 用法：cd video && BASE=http://localhost:3100 node scripts/rec-v6-student.mjs
import { openBrowser, recorder, BASE, login } from './rec-lib.mjs';

const QUERY = '想學畫畫，但完全沒基礎', CLUB = '中大松風美術與插畫社', CODE = 'ncu-art-01', W = 390, H = 844;
const { browser, ctx, page } = await openBrowser({ w: W, h: H });
await login(page, 'student-member@gmail.com', '/');
const cancel = () =>
  page.evaluate(async (code) => (await fetch(`/api/events/${code}/rsvp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'cancelled', privacy_mode: 'public_to_attendees', display_alias: null }) })).status, CODE);
const viewer = () => page.evaluate(async (c) => (await (await fetch(`/api/events/${c}`)).json()).viewer_rsvp, CODE);
console.log('pre-cancel', await cancel());

let code = 0;
try {
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500); // hydrate
  const R = await recorder(ctx, page, 'v6-student', { start: { x: 300, y: 600 }, w: W, h: H });
  const marks = {}, log = {};
  // 標記元素方框（視窗 CSS px）與虛擬時間；phrase 時再記該句文字本身的方框（高亮用）
  const mark = async (name, loc, phrase) => {
    await R.mark(name, loc);
    const m = { t: +R.vt().toFixed(2), scrollY: R.scrollY, box: await R.box(loc) };
    if (phrase) m.phraseBox = await loc.evaluate((el, p) => {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n; (n = w.nextNode()); ) { const i = n.data.indexOf(p); if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + p.length); const b = r.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; } }
      return null;
    }, phrase);
    marks[name] = m;
  };
  const docTop = (loc) => loc.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);

  await R.hold(1.5);
  const search = page.getByRole('searchbox', { name: '用一句話搜尋社團或活動' });
  await mark('searchbox', search);
  await R.click('searchbox', search, 0.8);
  await R.hold(0.3);
  await R.type(QUERY);
  if ((await search.inputValue()) !== QUERY) throw new Error('input mismatch（React onChange 沒觸發？）');
  await R.hold(0.4);
  const searchBtn = page.getByRole('button', { name: '搜尋', exact: true });
  const resp = page.waitForResponse((r) => r.url().includes('/api/discover/query'), { timeout: 150000 });
  await R.click('searchButton', searchBtn, 0.5);
  log.submitAt = +R.vt().toFixed(2);
  R.log('submit');
  const stream = await R.until(resp.then((r) => r.json()));
  const card = page.locator('article').first();
  await R.until(card.waitFor({ timeout: 30000 }));
  log.resultsAt = +R.vt().toFixed(2);
  R.log('results');
  await R.hold(0.5);

  // 斷言：第一張是美術社、推薦理由含「零基礎」
  const reasonLoc = card.locator('p').filter({ hasText: '零基礎' }).first();
  const first = stream?.items?.[0], club = first?.club ?? first?.post?.club ?? {};
  const reasonText = (await card.locator('p.text-brand-soft-fg').first().innerText().catch(() => '')) || '';
  const okCard = club.name === CLUB && reasonText.includes('零基礎') && (await reasonLoc.count()) > 0;
  console.log('first card:', club.name, '| reason:', reasonText);
  if (!okCard) { code = 2; throw new Error('first card / reason mismatch'); }

  // 讓整張卡下緣貼近視窗下緣，下面「本週可參加」等其他社團不入鏡
  const cardH = (await R.box(card)).height;
  await R.scrollTo(Math.max(0, (await docTop(card)) + cardH - (H - 10)), 1.0);
  await R.hold(0.4);
  await mark('artCard', card);
  await mark('aiReason', reasonLoc, '零基礎');
  log.reason = reasonText;
  await R.hold(3.0);

  // 進貼文
  await R.click('card', card.locator('a').first(), 0.7, [0.5, 0.3]);
  await R.until(page.waitForURL(/\/posts\//, { timeout: 30000 }));
  const para = page.getByText('不必擔心自己零基礎').first();
  await R.until(para.waitFor({ timeout: 30000 }));
  await R.hold(0.5);
  await R.scrollTo(Math.max(0, (await docTop(para)) - 300), 1.0);
  await R.hold(0.3);
  await mark('postBeginner', para, '不必擔心自己零基礎');
  await R.hold(2.5);

  // 進活動頁
  const link = page.locator(`a[href="/e/${CODE}"]`).first();
  await R.scrollTo((await docTop(link)) - 380, 1.0);
  await R.click('eventLink', link, 0.7);
  await R.until(page.waitForURL(new RegExp(`/e/${CODE}`), { timeout: 30000 }));
  const btn = page.getByRole('button', { name: '卡位', exact: true }).last(); // 手機版底部固定列的按鈕，不必捲動就能按
  await R.until(btn.waitFor({ timeout: 30000 }));
  await R.hold(2.5); // 頁首：標題、時間、地點、費用
  const tag = page.getByText('零基礎可', { exact: true }).first();
  await R.scrollTo(Math.max(0, (await docTop(tag)) - 300), 0.8);
  await R.hold(0.3);
  await mark('beginnerTag', tag);
  await R.hold(2.0);
  // 「N 人卡位」是人氣數字不可入鏡。卡位後它會插在頁內按鈕上方（按鈕下移約 85px）：先讓頁內按鈕頂端落在頁首列（65px）之上，
  // 卡位後數字就整個被擋在畫面外，「已卡位」按鈕與入場券仍完整入鏡。
  const inBtn = page.locator('#rsvp-section').getByRole('button', { name: '卡位', exact: true });
  await R.scrollTo((await docTop(inBtn)) + 10, 1.0);
  await mark('rsvpButton', btn);
  await R.hold(1.0);
  await R.click('rsvpButton', btn, 0.8);
  R.log('rsvpSent');
  const done = page.getByText('已卡位', { exact: false }).first();
  await R.until(done.waitFor({ timeout: 60000 }));
  log.rsvpDoneAt = +R.vt().toFixed(2);
  R.log('rsvpDone');
  await R.hold(0.6);
  await mark('rsvpDone', done);
  await R.hold(2.5);
  R.log('end');
  console.log(JSON.stringify(R.save({ query: QUERY, code: CODE, marks, log })));
  console.log(JSON.stringify({ marks, log }, null, 1));
} catch (e) {
  console.error(e.stack.split(String.fromCharCode(10)).slice(0, 4).join(String.fromCharCode(10)));
  if (!code) code = 1;
} finally {
  console.log('restore status', await cancel());
  console.log('after restore', JSON.stringify(await viewer()));
  await browser.close();
}
process.exitCode = code;
