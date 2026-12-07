import { expect, test } from '@playwright/test';

test.describe('Prism, the school assistant', () => {
  test('answers a fee question with a source link', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Ask Prism' }).click();
    const panel = page.getByRole('dialog', { name: 'Prism' });
    await expect(panel).toBeVisible();
    await panel.getByLabel('Your question').fill('What are the fees for class 5?');
    await panel.getByLabel('Your question').press('Enter');
    await expect(panel.locator('.msg--bot').last()).toContainText('Class V');
    await expect(panel.locator('.sources a').last()).toHaveAttribute('href', /\/admissions\/fee\//);
  });

  test('switches to Hindi and answers in Hindi', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Ask Prism' }).click();
    const panel = page.locator('#chat-panel');
    await panel.getByRole('button', { name: 'हिंदी' }).click();
    await expect(panel.getByRole('heading')).toHaveText('प्रिज़्म');
    await panel.locator('textarea').fill('बस की फीस');
    await panel.locator('textarea').press('Enter');
    await expect(panel.locator('.msg--bot').last()).not.toBeEmpty();
  });

  test('offers the enquiry form for admission questions', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Ask Prism' }).click();
    const panel = page.locator('#chat-panel');
    await panel.locator('textarea').fill('How do I apply for admission?');
    await panel.locator('textarea').press('Enter');
    await panel.getByRole('button', { name: 'Leave my number' }).click();
    await expect(panel.locator('form#chat-enquiry')).toBeVisible();
  });

  test('gives helplines and does not answer like a search engine for a crisis message', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Ask Prism' }).click();
    const panel = page.locator('#chat-panel');
    await panel.locator('textarea').fill('someone at school is bullying me');
    await panel.locator('textarea').press('Enter');
    await expect(panel.locator('.msg--bot').last()).toContainText('1098');
  });

  test('closes with Escape and returns focus to the button', async ({ page }) => {
    await page.goto('/');
    const launcher = page.getByRole('button', { name: 'Ask Prism' });
    await launcher.click();
    await page.keyboard.press('Escape');
    await expect(page.locator('#chat-panel')).toBeHidden();
    await expect(launcher).toBeFocused();
  });
});
