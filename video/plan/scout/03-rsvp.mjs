// Scout: event page + 卡位 stamp. Writes one RSVP for the test account, then sets it back to 'cancelled'.
import { launch, BASE, OUT, login } from './common.mjs';
const email = process.argv[2] ?? 'student-member@gmail.com';
const CODE = process.argv[3] ?? 'ncu-art-01'; // ncu-gd-01 already ended (2026/11/30), no 卡位 button
const b = await launch();
const anon = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'zh-TW' })).newPage();
if (!process.env.SKIP_ANON) {
for (const code of ['ncu-gd-01', 'ncu-art-01']) {
  await anon.goto(`${BASE}/e/${code}`, { waitUntil: 'networkidle' });
  await anon.waitForTimeout(1500);
  await anon.screenshot({ path: OUT + `event-${code}-anon.png` });
  await anon.screenshot({ path: OUT + `event-${code}-anon-full.png`, fullPage: true });
}
await anon.goto(`${BASE}/clubs/ncu-gamedev`, { waitUntil: 'networkidle' }); await anon.waitForTimeout(1500);
await anon.screenshot({ path: OUT + 'club-ncu-gamedev.png' }); await anon.screenshot({ path: OUT + 'club-ncu-gamedev-full.png', fullPage: true });
await anon.goto(`${BASE}/clubs/ncu-art`, { waitUntil: 'networkidle' }); await anon.waitForTimeout(1500);
await anon.screenshot({ path: OUT + 'club-ncu-art.png' }); await anon.screenshot({ path: OUT + 'club-ncu-art-full.png', fullPage: true });
}

const page = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'zh-TW' })).newPage();
await login(page, email, `/e/${CODE}`);
const cancel = () => page.evaluate(async (code) => (await fetch(`/api/events/${code}/rsvp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'cancelled', privacy_mode: 'public_to_attendees', display_alias: null }) })).status, CODE);
console.log('pre-cancel', await cancel());
await page.goto(`${BASE}/e/${CODE}`, { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
const btn = page.getByRole('button', { name: '卡位', exact: true });
await btn.scrollIntoViewIfNeeded(); await page.mouse.wheel(0, -150); await page.waitForTimeout(400);
await page.screenshot({ path: OUT + 'rsvp-01-before.png' });
const box = await page.locator('#rsvp-heading').locator('..').boundingBox();
console.log('rsvp panel box', JSON.stringify(box), 'button box', JSON.stringify(await btn.boundingBox()));
page.on('response', (r) => r.url().includes('/api/events/') && console.log('RESP', r.request().method(), r.url().replace(BASE, ''), r.status(), Date.now() - t0 + 'ms'));
const t0 = Date.now();
await btn.click();
for (const ms of [200, 450, 700, 1000, 1600]) {
  await page.waitForTimeout(ms - (Date.now() - t0) > 0 ? ms - (Date.now() - t0) : 0);
  await page.screenshot({ path: OUT + `rsvp-02-after-${ms}ms.png` });
}
await page.getByText('入場券').waitFor({ timeout: 60000 }).catch(() => console.log('no ticket after 60s'));
console.log('ticket visible at', Date.now() - t0, 'ms');
for (const ms of [0, 150, 300, 500, 900]) { await page.waitForTimeout(ms ? 150 : 0); await page.screenshot({ path: OUT + `rsvp-03-stamp-${ms}ms.png` }); }
await page.waitForTimeout(1500);
await page.screenshot({ path: OUT + 'rsvp-04-settled.png' });
const text = await page.locator('main').innerText();
console.log('count text hits:', (text.match(/\d+\s*人[^\n]{0,6}/g) || []).join(' / '));
// restore
console.log('restore status', await cancel());
console.log('after restore', JSON.stringify(await page.evaluate(async (c) => (await (await fetch(`/api/events/${c}`)).json()).viewer_rsvp, CODE)));
await b.close();
