// R2 AI 草稿錄影 → video/public/rec/r2/*.jpg + manifest.json；AI 回應存 plan/scout/r2-draft-response.json。
// 帳號 ncu-photo-editor@ncu.edu.tw（ncu-art 社長）。上傳 examples/posts/美術社行事曆.jpg。
// **不按發布**：勾選確認後游標停在發布按鈕上就結束，關掉瀏覽器（表單不送出，不寫入活動）。
// 用法：cd video && node scripts/rec-r2.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openBrowser, recorder, BASE, login, H } from './rec-lib.mjs';

const POSTER = fileURLToPath(new URL('../../examples/posts/美術社行事曆.jpg', import.meta.url));
// Chromium zh-TW 的 datetime-local 分段：年／月／日 上午|下午 時:分。年要按 → 才跳段；月、日、時打滿兩位自動跳；
// 上午／下午空白時按 ↓ 得「下午」。打 07 → 下午 7 點＝19:00。
const START = { date: '2026-12-10T19:00', steps: ['2026', 'ArrowRight', '12', '10', 'ArrowDown', 'ArrowRight', '07', '00'] };
const { browser, ctx, page } = await openBrowser();
await login(page, 'ncu-photo-editor@ncu.edu.tw', '/clubs/ncu-art/manage');
await page.goto(BASE + '/clubs/ncu-art/manage', { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
await page.getByRole('tab', { name: '發文' }).click();
await page.waitForTimeout(1000);
const aiCard = page.getByText('AI 海報辨識與文案整理', { exact: false }).first();
const docTop = async (loc) => loc.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
await page.evaluate((y) => scrollTo(0, y), (await docTop(aiCard)) - 120);
await page.waitForTimeout(600);

const R = await recorder(ctx, page, 'r2', { start: { x: 760, y: 640 } });
await R.mark('aiCardTitle', aiCard);
await R.hold(1.0);
const upload = page.locator('label', { hasText: '上傳海報圖 / PDF 自動辨識' });
await R.mark('uploadButton', upload);
const chooser = page.waitForEvent('filechooser');
const resp = page.waitForResponse((r) => r.url().includes('/api/ai/draft-from-raw'), { timeout: 150000 });
await R.click('uploadButton', upload, 0.8);
await (await chooser).setFiles(POSTER); // 系統檔案對話框不入鏡
R.log('parsingStart');
const draft = await R.until(resp.then((r) => r.json()));
R.log('parsingEnd');
await R.hold(0.6);
const titleLine = page.getByText('抽出標題：', { exact: false }).first();
const resultBlock = titleLine.locator('..');
// 結果區塊整塊入鏡
const rb = await R.box(resultBlock);
if (rb.y + rb.height > H - 40) await R.scrollTo(R.scrollY + rb.y + rb.height - H + 80, 0.8);
await R.mark('resultBlock', resultBlock);
await R.mark('resultTitle', titleLine);
await R.mark('missingHint', page.getByText('新手資訊建議補填', { exact: false }).first());
const applyBtn = page.getByRole('button', { name: '帶入「建立活動」表單' });
await R.mark('applyButton', applyBtn);
await R.hold(4.0);

await R.click('applyButton', applyBtn, 0.8);
R.log('applied');
await R.hold(1.0);
// 表單頂端的綠色提示
const notice = page.getByText('已將海報／文案解析欄位帶入活動建立表單', { exact: false }).first();
await notice.waitFor({ timeout: 10000 });
await R.scrollTo((await docTop(notice)) - 140, 0.8);
await R.mark('notice', notice);
await R.hold(1.2);
const titleField = page.locator('#club-manage-evtitle');
await R.scrollTo((await docTop(titleField)) - 220, 1.0);
await R.mark('titleField', titleField);
await R.mark('summaryField', page.locator('#club-manage-evsummary'));
await R.hold(1.5);

// 開始時間：AI 沒填（空的），幹部手動輸入
const start = page.locator('#club-manage-evstart');
await R.scrollTo((await docTop(start)) - 300, 1.0);
await R.mark('startField', start);
await R.mark('endField', page.locator('#club-manage-evend'));
const startEmpty = (await start.inputValue()) === '';
await R.hold(0.5);
const sb = await R.box(start);
await R.moveTo(sb.x + 20, sb.y + sb.height / 2, 0.6);
R.log('click', { name: 'startField', x: sb.x + 20, y: sb.y + sb.height / 2, box: sb });
await page.mouse.down(); await page.mouse.up();
R.log('typeStart');
for (const k of START.steps) {
  if (k.startsWith('Arrow')) { await page.keyboard.press(k); await R.hold(0.2); continue; }
  for (const ch of k) { await page.keyboard.type(ch); await R.hold(0.12); }
  await R.hold(0.15);
}
R.log('typeEnd');
const startValue = await start.inputValue();
await R.moveTo(sb.x + sb.width + 160, sb.y + sb.height + 60, 0.5); // 游標移開欄位
await R.hold(1.0);

// 地點、單次費用（AI 從海報抽出）
const loc = page.locator('#club-manage-evlocation'), fee = page.locator('#club-manage-evfee');
await R.scrollTo((await docTop(loc)) - 320, 1.2);
await R.mark('locationField', loc);
await R.mark('feeField', fee);
await R.hold(1.5);

// 底部：勾選確認，游標停在發布按鈕上（不按）
const confirmBox = page.getByText('我已確認 AI 填入的時間、地點與費用正確', { exact: false }).first();
await R.scrollTo((await docTop(confirmBox)) - 420, 1.2);
await R.mark('confirmLabel', confirmBox);
const publish = page.getByRole('button', { name: /發布活動並產生專屬短網址/ });
await R.mark('publishButton', publish);
await R.hold(0.5);
await R.click('confirm', confirmBox, 0.7, [0.1, 0.5]);
await R.hold(0.6);
await R.mark('publishButtonAfter', publish);
const pb = await R.box(publish);
await R.moveTo(pb.x + pb.width * 0.5, pb.y + pb.height * 0.5, 0.8);
R.log('hoverPublish');
await R.hold(2.5);
R.log('end');

const form = await page.evaluate(() => Object.fromEntries(['evtitle', 'evstart', 'evend', 'evlocation', 'evfee'].map((k) => [k, document.getElementById(`club-manage-${k}`)?.value])));
writeFileSync(new URL('../plan/scout/r2-draft-response.json', import.meta.url), JSON.stringify({ recordedAt: new Date().toISOString(), draft, startEmptyBeforeTyping: startEmpty, form }, null, 1));
const ok = startEmpty && form.evstart === START.date && form.evlocation?.includes('據德樓') && form.evfee === '350';
const stat = R.save({ ok, form, startEmpty, startValue });
console.log(JSON.stringify({ ok, startEmpty, form, missing: draft?.draft?.missing_beginner_fields, title: draft?.draft?.title, ...stat }, null, 1));
await browser.close(); // 不送出表單
if (!ok) process.exitCode = 2;
