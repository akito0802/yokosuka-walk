import { test, expect } from '@playwright/test';
test('existing application loads in mobile WebKit', async ({page}) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // Keep tests independent of remote APIs, telemetry and map services.
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') await route.continue();
    else await route.abort();
  });
  const response = await page.goto('/', {waitUntil:'domcontentloaded'});
  expect(response?.ok()).toBeTruthy();
  await expect(page).toHaveTitle(new RegExp("YOKOSUKA WALK"));
  for (const selector of ["#scene","#joy","#real","#credits"]) await expect(page.locator(selector).first()).toBeAttached();
  expect(await page.evaluate(() => window.innerWidth)).toBeLessThan(500);
  expect(errors).toEqual([]);
});
