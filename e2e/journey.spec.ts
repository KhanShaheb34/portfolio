import { expect, type Page, test } from '@playwright/test';

async function opening(page: Page) {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-journey', 'playing');
  await expect(page.locator('.journey-hills')).toBeInViewport();
}
async function settled(page: Page) {
  await expect(page.locator('[data-convo-live]')).toBeAttached();
  await expect(page.locator('html[data-journey]')).toHaveCount(0, {
    timeout: 7000,
  });
  await expect(page.locator('.journey')).toBeHidden();
  await expect(page.locator('.home-hero h1')).toHaveCSS('opacity', '1');
}
test('resizing between desktop and phone keeps exactly one navigation row', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const header = page.getByRole('banner');
  const menu = header.getByRole('button', { name: 'Menu' });
  const projects = header.getByRole('link', { name: 'Projects' });
  for (const width of [1500, 407, 760, 761, 1500, 320]) {
    await page.setViewportSize({ width, height: 893 });
    await expect(header).toHaveCSS('height', '44px');
    if (width <= 760) {
      await expect(menu).toBeVisible();
      await expect(projects).toBeHidden();
      await expect(page.getByTestId('hero-sky')).toBeInViewport();
      await menu.click();
      await expect(projects).toBeVisible();
      await page.keyboard.press('Escape');
    } else {
      await expect(menu).toBeHidden();
      await expect(
        header.getByRole('navigation').getByRole('link')
      ).toHaveCount(5);
      await expect(projects).toBeVisible();
    }
  }
});

test('the hills grow before playback, with the page at the top and nav available', async ({
  page,
}) => {
  await opening(page);
  await expect(page.getByRole('banner')).toBeInViewport();
  await expect(page.locator('.journey-hills')).toHaveAttribute(
    'data-hills',
    'grown'
  );
  await expect(page.locator('[data-seg][data-state="f"]')).toHaveCount(0);
  await settled(page);
  await expect(page.getByText('Who are you?')).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-journey', 'playing');
  await page.keyboard.press('Escape');
  await expect(page.locator('.journey')).toBeHidden({ timeout: 500 });
});
test('a wheel gesture exits the opening and keeps its scroll', async ({
  page,
}) => {
  await opening(page);
  await page.mouse.wheel(0, 690);
  await expect(page.locator('.journey')).toBeHidden({ timeout: 500 });
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await expect(page.getByText('What are you working on?')).toBeInViewport({
    timeout: 1000,
  });
  await settled(page);
});
test('the nav can open another page during the introduction', async ({
  page,
}) => {
  await opening(page);
  await page.getByRole('banner').getByText('Projects').click({ timeout: 1000 });
  await expect(page).toHaveURL('/projects');
  await page.goBack();
  await expect(page.locator('html')).toHaveAttribute('data-journey', 'playing');
  await settled(page);
});
test('reduced motion and hash links bypass the opening', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.journey')).toBeHidden({ timeout: 500 });
  await settled(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#notes');
  await expect(page.locator('.journey')).toBeHidden({ timeout: 500 });
});
test('changing motion preference closes an opening already underway', async ({
  page,
}) => {
  await opening(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.journey')).toBeHidden({ timeout: 500 });
  await settled(page);
});
test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });
  test('the menu opens during the intro, dismisses outside and follows a link', async ({
    page,
  }) => {
    await opening(page);
    const menu = page.getByRole('button', { name: 'Menu' });
    const projects = page
      .getByRole('banner')
      .getByRole('link', { name: 'Projects' });
    await expect(projects).toBeHidden();
    await menu.tap();
    await expect(projects).toBeInViewport();
    await expect(page.locator('.journey')).toBeHidden();
    await page.touchscreen.tap(45, 230);
    await expect(projects).toBeHidden();
    await menu.tap();
    await projects.tap();
    await expect(page).toHaveURL('/projects');
    await page.goBack();
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
  });
  test('a tap on the hills cannot activate a hidden link or start audio', async ({
    page,
  }) => {
    await opening(page);
    await page.touchscreen.tap(233, 335);
    await expect(page.locator('.journey')).toBeHidden({ timeout: 500 });
    await settled(page);
    await expect(
      page.getByRole('button', { name: 'Listen', exact: true })
    ).toBeVisible();
    expect(
      await page.locator('audio').evaluate((a: HTMLAudioElement) => a.paused)
    ).toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(375);
  });
});

for (const width of [390, 1440]) {
  test(`opening and footer draw identical hills at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.clock.setFixedTime(new Date('2026-12-12T12:10:00Z'));
    await opening(page);
    const scene = page.locator('.journey-hills');
    const footer = page.locator('footer canvas[data-sky]');
    await expect(scene).toHaveAttribute('data-hills', 'grown');
    const picture = (canvas: HTMLCanvasElement) => {
      const { width: w, height: h } = canvas.getBoundingClientRect();
      const data = canvas
        .getContext('2d')
        ?.getImageData(0, 0, canvas.width, canvas.height).data;
      if (!data) {
        throw new Error('Canvas missing');
      }
      let hash = 0;
      for (const value of data) {
        hash = (hash * 31 + value) % 1_000_000_007;
      }
      return { w, h, hash };
    };
    const intro = await scene.evaluate(picture);
    const ridge = page.locator('.journey-ridge');
    const near = page.locator('.journey-front');
    const topOf = (target: typeof near) =>
      target.evaluate((el) => el.getBoundingClientRect().top);
    const farStart = await topOf(ridge);
    const nearStart = await topOf(near);
    // At this height the extra terraces should lift the landscape well clear of the bottom.
    expect(farStart + intro.h).toBeLessThan(850 - 120);
    await page.waitForTimeout(500);
    expect(await topOf(ridge)).toBeCloseTo(farStart);
    expect(await topOf(near)).toBeCloseTo(nearStart);
    await expect
      .poll(
        async () =>
          (await topOf(near)) - nearStart - ((await topOf(ridge)) - farStart)
      )
      .toBeGreaterThan(4);
    expect(intro.hash).toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    await footer.scrollIntoViewIfNeeded();
    await expect(footer).toHaveAttribute('data-hills', 'grown', {
      timeout: 7500,
    });
    const end = await footer.evaluate(picture);
    // A moving layer can round its position by a fraction of a CSS pixel.
    expect(end.w).toBeCloseTo(intro.w, 2);
    expect(end.h).toBeCloseTo(intro.h, 2);
    expect(end.hash).toBe(intro.hash);
  });
}
