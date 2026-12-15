import { expect, type Page, test } from '@playwright/test';

async function visit(page: Page, path: string) {
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00'));
  await page.addInitScript(() => localStorage.setItem('theme', 'day'));
  await page.goto(path);
}

async function landscape(page: Page) {
  const hills = page.locator('footer [data-hills]');
  await hills.scrollIntoViewIfNeeded();
  await expect(hills).toHaveAttribute('data-hills', 'grown', {
    timeout: 12_000,
  });
  return hills;
}

test('the opening follows the pointer and the homepage sky settles back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await visit(page, '/');
  await expect(page.locator('html')).toHaveAttribute('data-journey', 'playing');
  const distance = page.locator('.journey-distance');
  const pan = () => distance.evaluate((el) => getComputedStyle(el).translate);
  const before = await pan();
  await page.mouse.move(1120, 430);
  await expect.poll(pan).not.toBe(before);
  await page.mouse.click(1120, 430);
  await expect(page.locator('.journey')).toBeHidden();
  const cloud = page.getByTestId('hero-sky').locator('[data-part="cloud-58"]');
  const box = await cloud.boundingBox();
  if (!box) {
    throw new Error('No cloud over the title');
  }
  await page.mouse.move(box.x + box.width / 3, box.y + box.height / 2);
  const drift = () => cloud.evaluate((el) => getComputedStyle(el).translate);
  await expect.poll(drift).not.toBe('none');
  await expect.poll(drift).toBe('none');
});

test('the breeze stays local and restores the original tea rows', async ({
  page,
}) => {
  await visit(page, '/about');
  const hills = await landscape(page);
  const box = await hills.boundingBox();
  if (!box) {
    throw new Error('No hills');
  }
  const pixels = (x: number) =>
    hills.evaluate((c: HTMLCanvasElement, left) => {
      const data = c
        .getContext('2d')
        ?.getImageData(left, c.height - 105, 96, 72).data;
      return data?.reduce((sum, v) => sum + v, 0);
    }, x);
  const before = await pixels(560);
  const far = await pixels(890);
  const y = box.y + box.height - 70;
  await page.mouse.move(520, y);
  await page.mouse.move(620, y, { steps: 8 });
  await expect.poll(() => pixels(560)).not.toBe(before);
  expect(await pixels(890)).toBe(far);
  await expect.poll(() => pixels(560)).toBe(before);
});

function flightColor(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!(canvas.width && ctx)) {
    return 'empty';
  }
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 0; i < pixels.length; i += 4) {
    if ((pixels.at(i + 3) ?? 0) > 80) {
      return (pixels.at(i) ?? 0) > 200 ? 'gold' : 'ink';
    }
  }
  return 'empty';
}

test.describe('touching the footer', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  test('birds, time changes, fireflies and shooting stars respect reduced motion', async ({
    page,
  }) => {
    await visit(page, '/about');
    const hills = await landscape(page);
    const color = () =>
      page.locator('footer canvas[inert]').evaluate(flightColor);
    const tea = { position: { x: 165, y: 205 } };
    await hills.tap(tea);
    await expect.poll(color).toBe('ink');
    await expect(hills).toHaveAttribute('data-hills', 'grown');
    for (const time of ['evening', 'night']) {
      await page
        .getByRole('button', { name: `Switch to ${time}`, exact: true })
        .tap();
      await expect(page.locator('html')).toHaveAttribute('data-time', time);
      expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe(
        time
      );
      await expect(page.locator('[data-time-toggle]')).toHaveAccessibleName(
        `Look of the site: ${time}`
      );
    }
    await expect.poll(color).toBe('empty');
    await hills.tap(tea);
    await expect.poll(color).toBe('gold');
    const sky = { position: { x: 300, y: 18 } };
    await hills.tap(sky);
    const star = page.getByTestId('shooting-star');
    await expect(star).toHaveAttribute('data-fly', '');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await hills.tap(tea);
    await hills.tap(sky);
    await expect.poll(color).toBe('empty');
    await expect(star).not.toHaveAttribute('data-fly', '');
    await page
      .getByRole('button', { name: 'Switch to morning' })
      .press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-time', 'morning');
  });
});
