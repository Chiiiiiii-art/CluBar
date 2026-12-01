// R3 卡位錄影 → video/public/rec/r3/*.jpg + manifest.json
// 帳號 student-member@gmail.com，活動 /e/ncu-art-01。
// 會寫一筆報名：錄影前先設為取消（確保按鈕是「卡位」），錄完再設回取消，還原資料（同 plan/scout/03-rsvp.mjs）。
// 用法：cd video && node scripts/rec-r3.mjs
import { openBrowser, recorder, BASE, login } from './rec-lib.mjs';

const CODE = 'ncu-art-01';
const { browser, ctx, page } = await openBrowser();
await login(page, 'student-member@gmail.com', `/e/${CODE}`);
const cancel = () =>
  page.evaluate(async (code) => (await fetch(`/api/events/${code}/rsvp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'cancelled', privacy_mode: 'public_to_attendees', display_alias: null }) })).status, CODE);
const viewer = () => page.evaluate(async (c) => (await (await fetch(`/api/events/${c}`)).json()).viewer_rsvp, CODE);
console.log('pre-cancel', await cancel());

let restored = null;
try {
  await page.goto(`${BASE}/e/${CODE}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  const btn = page.getByRole('button', { name: '卡位', exact: true });
  if (!(await btn.count())) throw new Error('沒有「卡位」按鈕（取消沒成功？）');
  const docTop = async (loc) => loc.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  const h1 = page.locator('h1').first();
  await page.evaluate((y) => scrollTo(0, y), Math.max(0, (await docTop(h1)) - 160));
  await page.waitForTimeout(600);

  const R = await recorder(ctx, page, 'r3', { start: { x: 1100, y: 700 } });
  await R.mark('title', h1);
  await R.hold(2.0);
  const cond = page.getByText('參加條件', { exact: false }).first();
  await R.scrollTo((await docTop(cond)) - 200, 1.4);
  await R.mark('conditions', cond);
  await R.mark('conditionsCard', cond.locator('xpath=ancestor::*[self::section or self::div][2]'));
  await R.hold(2.5);
  await R.scrollTo((await docTop(btn)) - 380, 1.4);
  await R.mark('rsvpButton', btn);
  const interest = page.getByRole('button', { name: '有興趣', exact: false }).first();
  if (await interest.count()) await R.mark('interestButton', interest);
  await R.hold(1.0);
  await R.click('rsvpButton', btn, 0.9);
  R.log('rsvpSent');
  await R.until(page.getByText('入場券', { exact: false }).first().waitFor({ timeout: 60000 }));
  R.log('ticketVisible');
  await R.hold(4.0);
  const ticket = page.getByText('入場券', { exact: false }).first();
  await R.mark('ticketLabel', ticket);
  await R.mark('ticketCard', ticket.locator('xpath=ancestor::*[self::section or self::div][2]'));
  const stamp = page.getByText('已卡位', { exact: false });
  for (let i = 0; i < Math.min(3, await stamp.count()); i++) await R.mark(`stamp${i}`, stamp.nth(i));
  // 禁止入鏡的區塊也記下位置，剪輯時避開
  const count = page.getByText(/\d+\s*人卡位/).first();
  if (await count.count()) await R.mark('avoidCount', count);
  const okBanner = page.getByText('卡位成功', { exact: false }).first();
  if (await okBanner.count()) await R.mark('avoidBanner', okBanner);
  await R.hold(1.0);
  R.log('end');
  const stat = R.save({ code: CODE });
  console.log(JSON.stringify(stat));
} finally {
  console.log('restore status', await cancel());
  restored = await viewer();
  console.log('after restore', JSON.stringify(restored));
  await browser.close();
}
