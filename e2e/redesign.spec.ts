import { expect, type Page, test } from '@playwright/test';

const DARK = /dark/;
const TO_DARK = /Switch to the dark theme/;
const TOGGLE = /Switch to the/;
const TWELVE_THINGS = /^Twelve things so far\./;
const EIGHT_ROLES = /^Eight roles since 2020\./;

const headingsVisible = (page: Page, names: string[]) =>
  Promise.all(
    names.map((name) =>
      expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    )
  );

const labelsVisible = (page: Page, labels: string[]) =>
  Promise.all(
    labels.map((label) =>
      expect(page.getByText(label, { exact: true })).toBeVisible()
    )
  );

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

test.describe('projects', () => {
  test('project page maps the JSON', async ({ page }) => {
    await page.goto('/projects/ramble');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Ramble' })
    ).toBeVisible();
    await headingsVisible(page, [
      'What is it?',
      'What does it do?',
      'What was hard?',
      'Notes',
    ]);
    await labelsVisible(page, ['Status', 'Stack', 'What happened', 'Links']);
    // Next in file order.
    await expect(
      page.locator('main a[href="/projects/claudebar"]')
    ).toBeVisible();
    await expect(page.getByText('Not yet: No outside users yet')).toBeVisible();
  });

  test('project without a screenshot still renders', async ({ page }) => {
    await page.goto('/projects/bochon');
    await expect(
      page.getByRole('heading', { name: 'What is it?' })
    ).toBeVisible();
    await expect(page.locator('main img')).toHaveCount(0);
  });

  test('projects list shows all twelve from data', async ({ page }) => {
    await page.goto('/projects');
    await expect(
      page.getByRole('heading', { level: 1, name: 'What have you made?' })
    ).toBeVisible();
    await expect(page.getByText(TWELVE_THINGS)).toBeVisible();
    await expect(page.locator('article')).toHaveCount(12);
    await expect(
      page.locator('article').nth(9).getByRole('heading', { level: 2 })
    ).toHaveText('Coterm');
  });
});

test.describe('work', () => {
  test('work list counts roles from data', async ({ page }) => {
    await page.goto('/work');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Where have you worked?' })
    ).toBeVisible();
    await expect(page.getByText(EIGHT_ROLES)).toBeVisible();
    await expect(page.locator('article')).toHaveCount(8);
    await expect(
      page.getByRole('heading', { name: 'Software Engineer, Ramble' })
    ).toBeVisible();
  });

  test('work page uses the project template', async ({ page }) => {
    await page.goto('/work/ramble');
    await headingsVisible(page, [
      'What was the job?',
      'What did you do?',
      'Notes',
    ]);
    await labelsVisible(page, [
      'When',
      'Where',
      'Type',
      'Stack',
      'What happened',
    ]);
  });
});
