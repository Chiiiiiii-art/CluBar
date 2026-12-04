// V7 截圖（元素層級、2 倍像素）→ video/public/v7/*.png + v7.json（AI 原文、尺寸）
// 段落：student（搜尋＋活動頁）、radar（創遊社 → 清大創客，雙方同意，錄完還原）、montage（一學期快剪）
// 用法：cd video && BASE=http://localhost:3072 node scripts/rec-v7.mjs [student] [radar] [montage]
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { launch } from '../plan/scout/common.mjs';

const BASE = process.env.BASE ?? 'http://localhost:3072';
const OUT = new URL('../public/v7/', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
mkdirSync(OUT, { recursive: true });
const META = OUT + 'v7.json';
const meta = existsSync(META) ? JSON.parse(readFileSync(META, 'utf8')) : {};
const save = () => writeFileSync(META, JSON.stringify(meta, null, 1));
const HIDE = `nextjs-portal, [data-nextjs-toast], [data-next-badge-root] { display: none !important; } *, *::before, *::after { animation-duration: 0s !important; transition-duration: 0s !important; caret-color: transparent !important; }`;

async function session(email, { w = 1280, h = 800 } = {}) {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, locale: 'zh-TW' });
  await ctx.addInitScript((css) => {
    const add = () => { const s = document.createElement('style'); s.textContent = css; document.documentElement.appendChild(s); };
    if (document.documentElement) add(); else document.addEventListener('DOMContentLoaded', add);
  }, HIDE);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  const s = page.locator('summary').filter({ hasText: /測試/ });
  if (await s.count()) await s.first().click();
  await page.locator('button[type=submit]').filter({ hasText: email }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 60000 });
  return { browser, page };
}
/** 元素截圖；記錄 CSS 尺寸 */
async function snap(name, loc, extra = {}) {
  await loc.scrollIntoViewIfNeeded();
  await loc.page().waitForTimeout(250);
  const b = await loc.boundingBox();
  await loc.screenshot({ path: OUT + name + '.png', scale: 'device' });
  meta.shots ??= {};
  meta.shots[name] = { w: Math.round(b.width), h: Math.round(b.height), ...extra };
  console.log('shot', name, meta.shots[name].w, meta.shots[name].h);
}
/** 子元素在父元素內的方框（CSS px），給影片畫強調框用 */
const rel = (parent, child) => Promise.all([parent.boundingBox(), child.boundingBox()]).then(([p, c]) => ({ x: c.x - p.x, y: c.y - p.y, w: c.width, h: c.height }));

const parts = process.argv.slice(2);
const want = (p) => parts.length === 0 || parts.includes(p);

// ---------- 學生 ----------
if (want('student')) {
  const QUERY = '想學畫畫，沒基礎，一週只能空一晚';
  const { browser, page } = await session('student-member@gmail.com');
  try {
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    const box = page.getByRole('searchbox', { name: '用一句話搜尋社團或活動' });
    const form = box.locator('xpath=ancestor::form[1]');
    await box.click();
    const chars = [...QUERY];
    await snap('search-00', form);
    for (let i = 0; i < chars.length; i++) {
      await page.keyboard.type(chars[i]);
      await form.screenshot({ path: OUT + `search-${String(i + 1).padStart(2, '0')}.png`, scale: 'device' });
    }
    meta.query = QUERY;
    meta.searchFrames = chars.length + 1;
    const resp = page.waitForResponse((r) => r.url().includes('/api/discover/query'), { timeout: 180000 });
    await page.getByRole('button', { name: '搜尋', exact: true }).click();
    await (await resp).json();
    const card = page.locator('article').first();
    await card.waitFor({ timeout: 30000 });
    await page.waitForTimeout(800);
    const reasonLoc = card.locator('p.text-brand-soft-fg').first();
    const reason = (await reasonLoc.innerText()).trim();
    console.log('reason:', reason);
    if (!reason.includes('零基礎')) throw new Error('推薦理由沒有「零基礎」，重跑');
    meta.reason = reason;
    meta.reasonBox = await rel(card, reasonLoc);
    await snap('result', card);

    // 活動頁：時間（喬時間卡）、程度（參加條件卡）、氣氛（社課照片）
    await page.goto(BASE + '/e/ncu-art-01', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const cardOf = (title) => page.getByRole('heading', { name: title, exact: true }).locator('xpath=ancestor::*[contains(@class,"tactile") or contains(@class,"rounded")][1]');
    await snap('ev-photo', page.getByRole('img', { name: '松風美術社迎新社課現場' }).first());
    await snap('ev-level', cardOf('參加條件'));
    await snap('ev-time', cardOf('喬時間／選主題'));
    await snap('ev-head', page.getByRole('heading', { level: 1 }).first());
    // 卡位：只截按鈕本身（卡位人數不可入鏡）
    const cancel = () => page.evaluate(async () => (await fetch('/api/events/ncu-art-01/rsvp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'cancelled', privacy_mode: 'public_to_attendees', display_alias: null }) })).status);
    console.log('pre-cancel', await cancel());
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    const btn = page.locator('#rsvp-section').getByRole('button', { name: '卡位', exact: true });
    await snap('rsvp-before', btn);
    await btn.click();
    const done = page.locator('#rsvp-section').getByRole('button', { name: /已卡位/ }).first();
    await done.waitFor({ timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(800);
    if (await done.count()) await snap('rsvp-after', done);
    else console.log('rsvp-after: 找不到「已卡位」按鈕，略過');
    console.log('restore', await cancel());
    save();
  } finally { await browser.close(); }
}

// ---------- 雷達：創遊社 → 清大創客，雙方同意 ----------
if (want('radar')) {
  const FROM = 'ncu-gamedev', TO_NAME = '清大創客智造社';
  let proposalId = null;
  {
    const { browser, page } = await session('ncu-csie-owner@ncu.edu.tw');
    try {
      await page.goto(BASE + '/together', { waitUntil: 'networkidle' });
      await page.getByRole('tab', { name: '找合作' }).click();
      const sel = page.getByLabel('選擇查看雷達的社團');
      await sel.waitFor({ timeout: 60000 });
      await sel.selectOption({ label: '中央大學遊戲創作社（創遊社）' });
      const card = page.locator('article, div').filter({ has: page.getByText(TO_NAME, { exact: true }) }).filter({ has: page.getByRole('button', { name: '有興趣聊聊' }) }).last();
      await card.waitFor({ timeout: 120000 });
      await page.waitForTimeout(1000);
      // 雷達卡原文（從 API 取，與畫面同一筆）
      const clubId = await sel.inputValue();
      const api = await page.evaluate(async (id) => (await fetch(`/api/collab/radar?club_id=${id}`)).json(), clubId);
      const m = api.matches.find((x) => x.target_club.name === TO_NAME);
      meta.radar = { idea_title: m.idea_title, idea_pitch: m.idea_pitch, why_text: m.why_text, from: '中央大學遊戲創作社（創遊社）', to: TO_NAME, to_school: m.target_club.university_short_name };
      await snap('radar-card', card);
      const section = page.getByText('跨校合辦雷達', { exact: true }).first().locator('xpath=ancestor::section[1]');
      if (await section.count()) await snap('radar-section', section);
      await card.getByRole('button', { name: '有興趣聊聊' }).click();
      const dialog = page.getByRole('dialog');
      await dialog.waitFor();
      await page.waitForTimeout(500);
      meta.radar.icebreaker = await dialog.getByLabel('想做什麼').inputValue();
      await snap('radar-dialog', dialog);
      const sent = page.waitForResponse((r) => r.url().includes('/api/collab/proposals') && r.request().method() === 'POST');
      await dialog.getByRole('button', { name: '送出合作提案' }).click();
      const j = await (await sent).json();
      proposalId = j.id ?? j.proposal?.id ?? null;
      meta.radar.proposalId = proposalId;
      await page.waitForTimeout(800);
      await snap('radar-sent', dialog).catch(() => console.log('radar-sent: 對話框已關，略過'));
      save();
    } finally { await browser.close(); }
  }
  {
    const { browser, page } = await session('nthu-maker-owner@nthu.edu.tw');
    try {
      await page.goto(BASE + '/clubs/nthu-maker/manage', { waitUntil: 'networkidle' });
      const tab = page.getByRole('tab', { name: /合作/ }).first();
      if (await tab.count()) await tab.click();
      const inbox = page.getByRole('heading', { name: '收到的邀請' });
      await inbox.waitFor({ timeout: 60000 });
      const row = inbox.locator('xpath=..').locator('li').filter({ hasText: '創遊社' }).first();
      await row.waitFor({ timeout: 30000 });
      await snap('inbox-before', row);
      await row.getByRole('button', { name: '有興趣，交換聯絡方式' }).click();
      await page.waitForTimeout(2000);
      await snap('inbox-after', row);
      save();
    } finally { await browser.close(); }
  }
  console.log('proposal', proposalId, '→ 用 scripts/tmp/v7restore.ts 還原');
}

// ---------- 一學期快剪 ----------
if (want('montage')) {
  const grab = async (email, url, name, locFn) => {
    const { browser, page } = await session(email);
    try {
      await page.goto(BASE + url, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1500);
      const loc = await locFn(page);
      await snap(name, loc);
    } catch (e) { console.log('montage fail', name, e.message.split('\n')[0]); }
    finally { await browser.close(); }
  };
  const near = (page, text) => page.getByText(text).first().locator('xpath=ancestor::*[contains(@class,"rounded")][1]');
  await grab('student-member@gmail.com', '/clubs/ncu-art', 'm-qa', (p) => near(p, '匿名問答箱'));
  await grab('student-member@gmail.com', '/clubs/ncu-art', 'm-cal', (p) => p.getByText('訂閱社團行事曆').first().locator('xpath=ancestor-or-self::a[1] | ancestor-or-self::button[1]').first());
  await grab('ncu-photo-editor@ncu.edu.tw', '/e/ncu-art-01', 'm-publish', async (p) => { await p.getByText('發到各平台', { exact: true }).first().click(); await p.waitForTimeout(1200); return p.getByText('發到 Discord').first().locator('xpath=ancestor::*[contains(@class,"rounded")][2]'); });
  await grab('ncu-photo-editor@ncu.edu.tw', '/clubs/ncu-art/manage', 'm-eval', (p) => near(p, '一鍵匯出年度評鑑'));
  await grab('ncu-osa@ncu.edu.tw', '/admin', 'm-admin', (p) => p.locator('main').first());
  save();
}
console.log('done');
