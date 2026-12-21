import { expect, type Page, test } from '@playwright/test';

const SCRIPT_CHUNKS = '**/_next/static/**/*.js';
const LAST_LINE = 'The dates are in the resume.';
const TOGGLE = /^Look of the site/;
const NOTES_TAB = /^Notes · (\d+)$/;
const ALL_NOTES = 15;
const LATE_MS = 5500;
const QUICK_MS = 800;
const SHOWS_ALL = /shows all of it/;
const AS_YOU_SCROLL = /as you scroll/;
const INDEXABLE = /index, follow/;

/** Home with the opening already dismissed. */
async function homePastOpening(page: Page) {
  await page.goto('/');
  await expect(page.locator('[data-convo-live]')).toBeAttached();
  await page.keyboard.press('Escape');
  await expect(page.locator('html[data-journey]')).toHaveCount(0);
}

test('scripts that arrive late leave a page already being read alone', async ({
  page,
}) => {
  await page.route(SCRIPT_CHUNKS, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, LATE_MS));
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  const last = page.getByText(LAST_LINE);
  await expect(last).toBeVisible({ timeout: 6000 });
  await expect(page.locator('[data-convo-live]')).toBeAttached({
    timeout: 15_000,
  });
  // Long enough for a replay to have hidden the later lines.
  await page.waitForTimeout(QUICK_MS);
  await expect(last).toBeVisible();
  await expect(page.locator('[data-seg][data-state="w"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Replay' })).toBeVisible();
});

const SEEN_WIDTH = 60;

test.describe('the voice', () => {
  test('on a phone, playing without sound says so where it can be seen', async ({
    page,
  }) => {
    await page.route('**/conversation-mix.mp3', (route) => route.abort());
    await page.setViewportSize({ width: 390, height: 844 });
    await homePastOpening(page);
    const status = page.getByTestId('status');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await expect(status).toHaveText('Playing without sound');
    const box = await status.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(SEEN_WIDTH);
  });

  test('a voice that failed to load says so, and loads on the next Listen', async ({
    page,
  }) => {
    const network = { down: true };
    await page.route('**/conversation-mix.mp3', (route) =>
      network.down ? route.abort() : route.continue()
    );
    await homePastOpening(page);
    const status = page.getByTestId('status');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await expect(status).toHaveText('Playing without sound');

    network.down = false;
    await page.getByRole('button', { name: 'Skip to notes' }).click();
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await expect
      .poll(
        () =>
          page
            .locator('audio')
            .evaluate((a: HTMLAudioElement) => a.currentTime),
        { timeout: 10_000 }
      )
      .toBeGreaterThan(0);
    await expect(status).toHaveText('Speaking');
  });
});

test('a share picture is ready before anyone asks for it', async ({
  request,
}) => {
  const first = await request.get('/share/home');
  expect(first.ok()).toBe(true);
  expect(first.headers()['cache-control']).toContain('public');
  expect(first.headers()['cache-control']).toContain('max-age=');
  const started = Date.now();
  const second = await request.get('/share/project-gg');
  expect(second.ok()).toBe(true);
  // Drawing one takes a second or more; a stored one comes straight back.
  expect(Date.now() - started).toBeLessThan(QUICK_MS);
});

test.describe('when the scripts fail to download', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(SCRIPT_CHUNKS, (route) => route.abort());
  });

  test('a project page does not show a demo that cannot run', async ({
    page,
  }) => {
    await page.goto('/projects/gg');
    await expect(page.locator('html[data-static]')).toBeAttached({
      timeout: 8000,
    });
    await expect(page.locator('#demo')).toBeHidden();
  });

  test('the projects list does not offer demos that cannot run', async ({
    page,
  }) => {
    await page.goto('/projects');
    await expect(page.locator('html[data-static]')).toBeAttached({
      timeout: 8000,
    });
    await expect(
      page.getByRole('link', { name: 'Try the demo' }).first()
    ).toBeHidden();
  });
});

test.describe('coming back to a page', () => {
  test('Vocables does not pull focus to a button off screen', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/projects/vocables');
    await page.getByRole('button', { name: 'Brief and clear' }).click();
    const next = page.getByRole('button', { name: 'Next word' });
    await expect(next).toBeFocused();
    await page.getByRole('banner').getByRole('link', { name: 'Work' }).click();
    await expect(page).toHaveURL('/work');
    await page.goBack();
    await expect(page).toHaveURL('/projects/vocables');
    await expect(next).toBeAttached();
    await page.waitForTimeout(QUICK_MS);
    await expect(next).not.toBeFocused();
  });

  test('Vocables still hands focus on after a return', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/projects/vocables');
    await page.getByRole('button', { name: 'Brief and clear' }).click();
    await page.getByRole('banner').getByRole('link', { name: 'Work' }).click();
    await expect(page).toHaveURL('/work');
    await page.goBack();
    await expect(page).toHaveURL('/projects/vocables');
    // "Next word" replaces itself: focus must land on the next question.
    await page.getByRole('button', { name: 'Next word' }).press('Enter');
    await expect(
      page.getByRole('button', { name: 'Easily distracted' })
    ).toBeFocused();
  });

  test('the theme picker left open is closed on return', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/projects');
    await page.getByRole('banner').getByRole('link', { name: 'About' }).click();
    await expect(page).toHaveURL('/about');
    const toggle = page.getByRole('button', { name: TOGGLE });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.goBack();
    await expect(page).toHaveURL('/projects');
    await page.goForward();
    await expect(page).toHaveURL('/about');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});

test('Skip to notes tells a screen reader why lines are missing', async ({
  page,
}) => {
  await homePastOpening(page);
  const skip = page.getByRole('button', { name: 'Skip to notes' });
  await expect(skip).toHaveAccessibleDescription(AS_YOU_SCROLL);
  await skip.click();
  await expect(page.getByRole('button', { name: 'Replay' })).toBeVisible();
  await expect(page.getByText(AS_YOU_SCROLL)).toHaveCount(0);
});

test('the Skip hint does not promise what scrolling cannot do', async ({
  page,
}) => {
  await homePastOpening(page);
  // While listening, lines follow the voice: scrolling reveals nothing.
  await page.getByRole('button', { name: 'Listen', exact: true }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  const skip = page.getByRole('button', { name: 'Skip to notes' });
  await expect(skip).toHaveAccessibleDescription(SHOWS_ALL);
  await expect(skip).not.toHaveAccessibleDescription(AS_YOU_SCROLL);
});

test('with reduced motion nothing is hidden, so Skip carries no hint', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Listen', exact: true }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  const skip = page.getByRole('button', { name: 'Skip to notes' });
  await expect(skip).toBeVisible();
  await expect(page.locator('[data-seg][data-state="w"]')).toHaveCount(0);
  await expect(skip).toHaveAccessibleDescription('');
});

test.describe('a page that is not there', () => {
  for (const path of ['/nope', '/projects/nope', '/work/nope']) {
    test(`${path} does not pass itself off as the home page`, async ({
      page,
    }) => {
      await page.goto(path);
      await expect(
        page.getByRole('heading', { level: 1, name: 'Is this page here?' })
      ).toBeVisible();
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
      await expect(page.locator('meta[property="og:url"]')).toHaveCount(0);
      await expect(page.locator('meta[name="description"]')).toHaveCount(0);
      const robots = await page
        .locator('meta[name="robots"]')
        .evaluateAll((tags) => tags.map((tag) => tag.getAttribute('content')));
      expect(robots.length).toBeGreaterThan(0);
      for (const content of robots) {
        expect(content).not.toMatch(INDEXABLE);
      }
    });
  }
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the Notes tab counts the notes that have landed', async ({ page }) => {
    await homePastOpening(page);
    const tab = page.getByRole('button', { name: NOTES_TAB });
    const landed = async () =>
      Number(NOTES_TAB.exec((await tab.textContent()) ?? '')?.[1]);
    expect(await landed()).toBeLessThan(ALL_NOTES);
    await page.getByRole('button', { name: 'Skip to notes' }).click();
    await expect(tab).toHaveText(`Notes · ${ALL_NOTES}`);
  });
});
