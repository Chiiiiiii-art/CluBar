// v6 幹部段錄影（桌機 1280×800）→ video/public/rec/v6-handover/、v6-procedures/、v6-poster/
// 做法：前社長 ncu-photo-editor 交接給阿哲 student-verified（不入鏡，用 API）→ 阿哲在 /me 按「接受交接」入鏡 →
// 管理後台 → 首頁流程提示 → 行政流程 → 發文分頁上傳海報。結束時交回前社長並清掉本次寫入的資料。
// 用法：cd video && BASE=http://localhost:3100 node scripts/rec-v6-officer.mjs
// 結束碼 2：AI 沒抽出「零基礎可否」，不要改查詢或素材，直接重跑。
// 重跑安全：開頭若阿哲還是社長或有卡住的交接邀請，先還原；結束一定還原（含中途失敗）。
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
import { openBrowser, recorder, BASE, login, H } from './rec-lib.mjs';

const POSTER = fileURLToPath(new URL('../../examples/posts/美術社行事曆.jpg', import.meta.url));
const OLD = 'ncu-photo-editor@ncu.edu.tw', NEW = 'student-verified@ncu.edu.tw', SLUG = 'ncu-art';
// 示範資料（影片角落標「示範資料」）：資料庫裡沒有學長姐提醒，錄影前寫一則，結束時刪掉
const TIP = '成果簡報要附活動照片，截止前一週先寄給承辦窗口確認格式。';

for (const f of ['.env.local', '.env']) { try { process.loadEnvFile(new URL('../../' + f, import.meta.url)); } catch {} }
const sql = postgres(process.env.DIRECT_URL || process.env.DATABASE_URL, { max: 1 });
const [club] = await sql`select id from clubs where slug = ${SLUG}`;
const ownerEmail = async () => (await sql`
  select u.email from club_memberships m join users u on u.id = m.user_id
  where m.club_id = ${club.id} and m.role = 'owner' and m.ended_at is null`).map((r) => r.email);

const { browser, ctx, page } = await openBrowser(); // page = 阿哲（入鏡）
const oldCtx = await browser.newContext({ locale: 'zh-TW' });
const oldPage = await oldCtx.newPage();
const api = async (c, method, url, data) => {
  const r = await c.request.fetch(BASE + url, { method, data, headers: { 'content-type': 'application/json' } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok()) throw Object.assign(new Error(`${method} ${url} ${r.status()} ${JSON.stringify(j)}`), { status: r.status() });
  return j;
};
const handoverTo = async (fromCtx, toEmail) => (await api(fromCtx, 'POST', `/api/clubs/${SLUG}/handovers`, { to_campus_email: toEmail })).handover.id;
const respond = (c, id, action) => api(c, 'POST', `/api/handovers/${id}/respond`, { action });
const cleanup = async () => {
  await sql`delete from campus_procedure_tips where club_id = ${club.id} and body = ${TIP}`;
  await sql`delete from club_procedure_progress where club_id = ${club.id}`;
  // 每次交接都會多一列 alumni 成員紀錄，而管理頁會挑到舊的 alumni 列（顯示「歷屆校友」），所以還原成錄影前的樣子：
  // 阿哲不留任何列；前社長只留最早那一列，改回在任社長。
  await sql`delete from club_memberships where club_id = ${club.id} and user_id = (select id from users where email = ${NEW})`;
  const oldRows = await sql`select m.id from club_memberships m join users u on u.id = m.user_id where m.club_id = ${club.id} and u.email = ${OLD} order by m.joined_at`;
  if (oldRows.length > 1) await sql`delete from club_memberships where id in ${sql(oldRows.slice(1).map((r) => r.id))}`;
  if (oldRows.length) await sql`update club_memberships set role = 'owner', ended_at = null where id = ${oldRows[0].id}`;
  // 交接產生的站內通知（通知鈴鐺數字每次會變，清掉才能讓兩次錄影畫面一致）
  await sql`delete from notifications where type in ('handover_invite', 'handover_resolved', 'collab_profile_handover') and user_id in (select id from users where email in (${OLD}, ${NEW}))`;
};
/** 確保前社長是社長，沒有卡住的邀請（上一次中途失敗、或結束時還原） */
async function handBack() {
  await sql`update club_handovers set status = 'cancelled', resolved_at = now() where club_id = ${club.id} and status = 'pending'`;
  const owners = await ownerEmail();
  if (owners.length === 1 && owners[0] === OLD) return;
  if (owners.length === 1 && owners[0] === NEW) { const id = await handoverTo(ctx, OLD); await respond(oldCtx, id, 'accept'); return; }
  throw new Error('社長狀態不明：' + owners.join(','));
}

let exit = 0;
try {
  await login(oldPage, OLD, '/');
  await login(page, NEW, '/');
  await handBack(); // 上一次中途失敗時的還原
  await cleanup();
  // Step 1：前社長發起交接（不入鏡）
  const hid = await handoverTo(oldCtx, NEW);

  // Step 2：v6-handover —— 阿哲在個人中心按「接受交接」，再進管理後台
  await page.goto(BASE + '/me', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const card = page.getByText('待確認的社長交接邀請', { exact: false }).first();
  await card.waitFor({ timeout: 15000 });
  const docTop = async (loc) => loc.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  await page.evaluate((y) => scrollTo(0, y), Math.max(0, (await docTop(card)) - 140));
  await page.waitForTimeout(500);
  let R = await recorder(ctx, page, 'v6-handover', { start: { x: 760, y: 640 } });
  const inviteCard = card.locator('xpath=ancestor::div[contains(@class,"tactile")][1]');
  await R.mark('inviteCard', (await inviteCard.count()) ? inviteCard : card);
  await R.hold(1.5);
  const accept = page.getByRole('button', { name: '接受交接' });
  await R.mark('acceptButton', accept);
  const resp = page.waitForResponse((r) => r.url().includes(`/api/handovers/${hid}/respond`), { timeout: 30000 });
  await R.click('acceptButton', accept, 0.9);
  R.log('acceptSent');
  await R.until(resp);
  await R.hold(0.5);
  await R.mark('acceptedMsg', page.getByText('已接受社長交接', { exact: false }).first());
  R.log('accepted');
  await R.hold(1.5);
  // 進管理後台（換頁不入鏡，成片在此切）
  await page.goto(BASE + `/clubs/${SLUG}/manage`, { waitUntil: 'networkidle' });
  const badge = page.getByText('你的權限：社長', { exact: false }).first();
  await badge.waitFor({ timeout: 20000 }).catch(async (e) => { console.error('URL', page.url(), (await page.locator('body').innerText()).slice(0, 400)); throw e; });
  await page.waitForTimeout(800);
  R.log('manageLoaded');
  await R.mark('roleBadge', badge);
  await R.hold(2.0);
  const past = page.getByRole('heading', { name: '近期活動清單' }).locator('..');
  const pastTop = await docTop(past);
  await R.scrollTo(Math.max(0, pastTop - 200), 1.2);
  await R.mark('pastEvents', past);
  await R.hold(2.5);
  R.log('end');
  const s1 = R.save({ handoverId: hid });
  console.log('v6-handover', JSON.stringify(s1));

  // Step 3：v6-procedures —— 首頁提示 → 行政流程
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const strip = page.getByRole('link', { name: /看怎麼辦/ });
  await strip.waitFor({ timeout: 20000 });
  const stripText = (await strip.innerText()).trim();
  const procTitle = stripText.match(/還沒辦(.+?) · 看怎麼辦/)?.[1];
  if (!procTitle) throw new Error('首頁提示格式不符：' + stripText);
  const [proc] = await sql`select p.id from campus_procedures p join clubs c on c.university_id = p.university_id where c.id = ${club.id} and p.title = ${procTitle}`;
  const [oldUser] = await sql`select id from users where email = ${OLD}`;
  await sql`insert into campus_procedure_tips (procedure_id, club_id, author_user_id, body) values (${proc.id}, ${club.id}, ${oldUser.id}, ${TIP})`;
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  R = await recorder(ctx, page, 'v6-procedures', { start: { x: 900, y: 600 } });
  await R.hold(1.2);
  await R.mark('procedureHint', strip);
  await R.click('procedureHint', strip, 0.9);
  R.log('hintClicked');
  await page.waitForURL(/tab=procedures/, { timeout: 20000 });
  await page.waitForLoadState('networkidle');
  const tipText = page.getByText('辦過的人提醒你', { exact: false }).first();
  await tipText.waitFor({ timeout: 20000 });
  await page.waitForTimeout(600);
  await R.hold(0.8);
  const heading = page.getByRole('heading', { name: procTitle, exact: true });
  const procCard = heading.locator('xpath=ancestor::div[contains(@class,"tactile")][1]');
  const pc = (await procCard.count()) ? procCard : heading.locator('../../..');
  await R.scrollTo(Math.max(0, (await docTop(heading)) - 150), 1.0);
  await R.mark('procedureCard', pc);
  await R.mark('tip', tipText.locator('..'));
  R.log('cardShown');
  await R.hold(3.0);
  R.log('end');
  const s2 = R.save({ procedure: procTitle, stripText });
  console.log('v6-procedures', JSON.stringify(s2));

  // Step 4：v6-poster —— 發文分頁上傳海報（不按發布）
  await page.goto(BASE + `/clubs/${SLUG}/manage`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.getByRole('tab', { name: '發文' }).click();
  await page.waitForTimeout(1000);
  const aiCard = page.getByText('AI 海報辨識與文案整理', { exact: false }).first();
  await page.evaluate((y) => scrollTo(0, y), (await docTop(aiCard)) - 120);
  await page.waitForTimeout(600);
  R = await recorder(ctx, page, 'v6-poster', { start: { x: 760, y: 640 } });
  await R.mark('aiCardTitle', aiCard);
  await R.hold(1.0);
  const upload = page.locator('label', { hasText: '上傳海報圖 / PDF 自動辨識' });
  await R.mark('uploadButton', upload);
  const chooser = page.waitForEvent('filechooser');
  const dr = page.waitForResponse((r) => r.url().includes('/api/ai/draft-from-raw'), { timeout: 180000 });
  await R.click('uploadButton', upload, 0.8);
  await (await chooser).setFiles(POSTER);
  R.log('parsingStart');
  const draft = await R.until(dr.then((r) => r.json()));
  R.log('parsingEnd');
  const missing = draft?.draft?.missing_beginner_fields ?? [];
  const hasBeginner = missing.includes('零基礎可否');
  const titleLine = page.getByText('抽出標題：', { exact: false }).first();
  await titleLine.waitFor({ timeout: 15000 });
  R.log('resultAt');
  await R.hold(0.6);
  const resultBlock = titleLine.locator('..');
  const rb = await R.box(resultBlock);
  if (rb.y + rb.height > H - 40) await R.scrollTo(R.scrollY + rb.y + rb.height - H + 80, 0.8);
  await R.mark('resultBlock', resultBlock);
  const miss = page.getByText('新手資訊建議補填', { exact: false }).first();
  await R.mark('missingFields', miss);
  const applyBtn = page.getByRole('button', { name: '帶入「建立活動」表單' });
  await R.mark('applyButton', applyBtn);
  await R.hold(4.0);
  // 把抽出的欄位帶進建立活動表單，露出地點與費用
  await R.click('applyButton', applyBtn, 0.8);
  R.log('applied');
  await R.hold(1.0);
  const loc = page.locator('#club-manage-evlocation'), fee = page.locator('#club-manage-evfee');
  await loc.waitFor({ timeout: 10000 });
  await R.scrollTo((await docTop(loc)) - 320, 1.2);
  await R.mark('locationField', loc);
  await R.mark('feeField', fee);
  const form = await page.evaluate(() => Object.fromEntries(['evlocation', 'evfee'].map((k) => [k, document.getElementById(`club-manage-${k}`)?.value])));
  { const a = await R.box(loc), b = await R.box(fee), x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); // 兩欄的外框
    R.log('box', { name: 'aiFields', box: { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y }, scrollY: R.scrollY }); }
  await R.hold(2.5);
  R.log('end');
  const s3 = R.save({ missing, hasBeginner, form });
  console.log('v6-poster', JSON.stringify({ ...s3, missing, form }));
  writeFileSync(new URL('../plan/scout/v6-officer-draft-response.json', import.meta.url), JSON.stringify({ recordedAt: new Date().toISOString(), draft }, null, 1));
  if (!hasBeginner) { console.error('missing_beginner_fields 不含「零基礎可否」：', missing); exit = 2; }
} catch (e) {
  console.error(e);
  exit = exit || 1;
} finally {
  try { await handBack(); await cleanup(); } catch (e) { console.error('還原失敗', e); exit = 1; }
  const [pr] = await sql`select count(*)::int n from club_procedure_progress where club_id = ${club.id}`;
  const [tp] = await sql`select count(*)::int n from campus_procedure_tips where club_id = ${club.id} and body = ${TIP}`;
  const [pd] = await sql`select count(*)::int n from club_handovers where club_id = ${club.id} and status = 'pending'`;
  console.log('final state', JSON.stringify({ owners: await ownerEmail(), progress: pr.n, tips: tp.n, pending: pd.n }));
  await sql.end();
  await browser.close();
}
process.exit(exit);
