import { expect, test } from '@playwright/test';

test('enquiry form shows errors, then sends a valid enquiry', async ({ page }) => {
  await page.goto('/admissions/enquiry/');
  const form = page.locator('form#enquiry');
  await form.getByRole('button', { name: 'Send enquiry' }).click();
  await expect(form.locator('#enquiry-phone-err')).toHaveText(/10-digit/);

  await form.getByLabel('Parent or guardian name').fill('Test Parent');
  await form.getByLabel('Mobile number').fill('98765 43210');
  await form.getByLabel('Class sought').selectOption('Class V');
  await form.getByRole('checkbox').check();
  await page.waitForTimeout(2600); // the form ignores submissions made in under 2.5 seconds
  await form.getByRole('button', { name: 'Send enquiry' }).click();
  await expect(form.getByRole('status')).toHaveText(/Thank you/);
});
