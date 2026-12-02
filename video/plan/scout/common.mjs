// Shared: cached Chromium 1248 (installed playwright expects 1255; avoid downloading).
import { chromium } from 'playwright';
export const BASE = process.env.BASE ?? 'http://localhost:3000';
export const OUT = new URL('../screens/', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
export const launch = () => chromium.launch({
  executablePath: 'C:/Users/alexl/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe',
});
export async function login(page, email, callbackUrl = '/') {
  await page.goto(`${BASE}/login?callbackUrl=${encodeURIComponent(callbackUrl)}`, { waitUntil: 'networkidle' });
  const summary = page.locator('summary').filter({ hasText: /測試/ });
  if (await summary.count()) await summary.first().click();
  await page.locator('button[type=submit]').filter({ hasText: email }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30000 });
}
