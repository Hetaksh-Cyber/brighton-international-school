import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const KEY_PAGES = [
  '/',
  '/about/',
  '/curriculum/',
  '/admissions/',
  '/admissions/fee/',
  '/infrastructure/',
  '/notices/',
  '/news/',
  '/contact/',
  '/about/careers/',
  '/about/disclosure/',
  '/prism/',
];

for (const path of KEY_PAGES) {
  test(`${path} loads, has one h1 and passes automated accessibility checks`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('old addresses redirect permanently', async ({ request }) => {
  const res = await request.get('/fee/', { maxRedirects: 0 });
  expect(res.status()).toBe(301);
  expect(res.headers()['location']).toContain('/admissions/fee/');
});

test('unknown pages show the friendly 404', async ({ page }) => {
  const res = await page.goto('/no-such-page/');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page has moved');
});

test('main navigation reaches admissions', async ({ page, isMobile }) => {
  await page.goto('/');
  if (isMobile) {
    await page.getByRole('button', { name: 'Menu' }).click();
    await page
      .locator('#menu')
      .getByRole('link', { name: /Admissions/ })
      .first()
      .click();
  } else {
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: /Admissions/ })
      .click();
  }
  await expect(page).toHaveURL(/\/admissions\/$/);
});

test('gallery opens a photo in the lightbox and closes with Escape', async ({ page }) => {
  await page.goto('/infrastructure/');
  await page.locator('button.pg__item').first().click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});
