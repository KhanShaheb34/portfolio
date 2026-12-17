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

test('a sweep lifts birds without disturbing the painted tea rows', async ({
  page,
}) => {
  await visit(page, '/about');
  const hills = await landscape(page);
  const box = await hills.boundingBox();
  if (!box) {
    throw new Error('No hills');
  }
  const layer = page.locator('footer canvas[inert]');
  const picture = () => hills.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const before = await picture();
  const y = box.y + box.height - 70;
  await page.mouse.move(520, y);
  await page.mouse.move(620, y, { steps: 8 });
  await expect.poll(() => layer.evaluate(flightColor)).toBe('ink');
  expect((await picture()) === before).toBe(true);
  await page.mouse.click(620, y);
  await expect(hills).toHaveAttribute('data-hills', 'grown');
  expect((await picture()) === before).toBe(true);
  await expect(layer).toHaveAttribute('width', '0', { timeout: 7000 });
});

function flightColor(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!(canvas.width && ctx)) {
    return 'empty';
  }
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 0; i < pixels.length; i += 4) {
    if ((pixels.at(i + 3) ?? 0) < 100) {
      continue;
    }
    const red = pixels.at(i) ?? 0;
    if (red < 120) {
      return 'ink';
    }
    if (red > 235 && (pixels.at(i + 2) ?? 0) < 190) {
      return 'gold';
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
  test('a horizontal brush lifts birds and a vertical drag scrolls', async ({
    page,
  }) => {
    await visit(page, '/about');
    const hills = await landscape(page);
    const layer = page.locator('footer canvas[inert]');
    const box = await hills.boundingBox();
    if (!box) {
      throw new Error('No hills');
    }
    const input = await page.context().newCDPSession(page);
    const drag = async (dx: number, dy: number) => {
      for (let i = 0; i <= 10; i++) {
        await input.send('Input.dispatchTouchEvent', {
          type: i === 0 ? 'touchStart' : 'touchMove',
          touchPoints: [
            { x: 90 + (dx * i) / 10, y: box.y + 194 + (dy * i) / 10 },
          ],
        });
      }
      await input.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
    };
    const scroll = () => page.evaluate(() => window.scrollY);
    const initial = await scroll();
    await drag(180, 0);
    await expect.poll(() => layer.evaluate(flightColor)).toBe('ink');
    expect(await scroll()).toBe(initial);
    // Let the flight finish so any movement from a vertical drag is visible.
    await expect(layer).toHaveAttribute('width', '0', { timeout: 7000 });
    await drag(0, 64);
    await expect.poll(scroll).toBeLessThan(initial);
    await expect(layer).toHaveAttribute('width', '0');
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
