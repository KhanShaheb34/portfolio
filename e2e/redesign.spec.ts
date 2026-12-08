import { expect, test } from '@playwright/test';

const DARK = /dark/;
const TO_DARK = /Switch to the dark theme/;
const TOGGLE = /Switch to the/;

test.describe('theme', () => {
  test('theme follows the system on a first visit', async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: 'dark' });
    const page = await context.newPage();
    await page.goto('/about');
    await expect(page.locator('html')).toHaveClass(DARK);
    await context.close();
  });

  test('theme choice survives a reload', async ({ page }) => {
    await page.goto('/about');
    await page.getByRole('button', { name: TO_DARK }).click();
    await expect(page.locator('html')).toHaveClass(DARK);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(DARK);
  });

  test('page renders when storage is blocked', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('blocked');
        },
      });
    });
    await page.goto('/about');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.getByRole('button', { name: TOGGLE }).click();
    await expect(page.locator('html')).toHaveClass(DARK);
  });
});
