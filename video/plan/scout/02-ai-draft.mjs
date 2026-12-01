// Scout: AI poster draft. Stops before publish (no DB writes except whatever the AI route logs).
// usage: node 02-ai-draft.mjs <email> <clubSlug> <posterPath> <tag>
import { launch, BASE, OUT, login } from './common.mjs';
const [email = 'ncu-photo-editor@ncu.edu.tw', slug = 'ncu-art', poster = '../examples/posts/美術社社大.jpg', tag = 'art'] = process.argv.slice(2);
const b = await launch();
const page = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'zh-TW' })).newPage();
page.on('console', (m) => m.type() === 'error' && console.error('CONSOLE', m.text()));
await login(page, email, `/clubs/${slug}/manage`);
await page.goto(`${BASE}/clubs/${slug}/manage`, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.screenshot({ path: OUT + `ai-${tag}-01-manage.png` });
await page.getByRole('tab', { name: '發文' }).click();
await page.waitForTimeout(800);
await page.screenshot({ path: OUT + `ai-${tag}-02-posts-tab.png` });
const input = page.locator('label', { hasText: '上傳海報圖 / PDF 自動辨識' }).locator('input[type=file]');
const t0 = Date.now();
const [resp] = await Promise.all([
  page.waitForResponse((r) => r.url().includes('/api/ai/draft-from-raw'), { timeout: 120000 }),
  input.setInputFiles(poster),
]);
await page.waitForTimeout(300);
await page.screenshot({ path: OUT + `ai-${tag}-03-parsing.png` }).catch(() => {});
const json = await resp.json();
const ms = Date.now() - t0;
await page.waitForTimeout(1000);
const card = page.getByText('抽出標題：').locator('..');
await card.scrollIntoViewIfNeeded();
await page.screenshot({ path: OUT + `ai-${tag}-04-result.png` });
console.log(JSON.stringify({ ms, status: resp.status(), degraded: json.degraded, warnings: json.warnings, draft: json.draft }, null, 2));
await page.getByRole('button', { name: '帶入「建立活動」表單' }).click();
await page.waitForTimeout(1500);
await page.screenshot({ path: OUT + `ai-${tag}-05-event-form.png` });
await page.getByText('AI 先幫你填好了').first().scrollIntoViewIfNeeded();
await page.mouse.wheel(0, -200); await page.waitForTimeout(500);
await page.screenshot({ path: OUT + `ai-${tag}-06-notice.png` });
const fields = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('form input, form textarea, form select')]
  .filter((e) => e.id && e.type !== 'file' && e.type !== 'hidden').map((e) => [e.id, e.type === 'checkbox' ? e.checked : e.value?.slice(0, 80)])));
console.log(JSON.stringify(fields, null, 2));
const confirm = page.getByText('我已確認 AI 填入的時間、地點與費用正確');
await confirm.scrollIntoViewIfNeeded(); await page.mouse.wheel(0, 250); await page.waitForTimeout(500);
await page.screenshot({ path: OUT + `ai-${tag}-07-confirm.png` });
await page.screenshot({ path: OUT + `ai-${tag}-08-form-full.png`, fullPage: true });
await b.close();
