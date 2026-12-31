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

test('a fresh sweep still responds while two earlier flocks are flying', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await visit(page, '/about');
  const hills = await landscape(page);
  const y = await hills.evaluate(
    (el) => el.getBoundingClientRect().bottom - 80
  );
  await page.mouse.click(150, y);
  await page.mouse.click(300, y);
  const layer = page.locator('footer canvas[inert]');
  await expect.poll(() => layer.evaluate(flightColor)).toBe('ink');
  // Approach from above so the pointer first enters on the right.
  await page.mouse.move(940, 120);
  await page.mouse.move(940, y);
  await page.mouse.move(1160, y, { steps: 8 });
  await expect
    .poll(
      () =>
        layer.evaluate((canvas: HTMLCanvasElement) => {
          const pixels = canvas
            .getContext('2d')
            ?.getImageData(900, 0, 380, canvas.height).data;
          return pixels?.some((value, i) => i % 4 === 3 && value > 100);
        }),
      { timeout: 1800 }
    )
    .toBe(true);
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
  test('a tap during growth lifts birds without cutting the drawing short', async ({
    page,
  }) => {
    await visit(page, '/about');
    const hills = page.locator('footer [data-hills]');
    await hills.scrollIntoViewIfNeeded();
    await expect(hills).toHaveAttribute('data-hills', 'growing');
    const light = page.locator('footer .hill-light');
    await expect(light).toBeVisible();
    await hills.tap({ position: { x: 165, y: 205 } });
    await expect
      .poll(() => page.locator('footer canvas[inert]').evaluate(flightColor))
      .toBe('ink');
    await expect(hills).toHaveAttribute('data-hills', 'growing');
    await expect(hills).toHaveAttribute('data-hills', 'grown');
    await expect(light).toHaveCSS('animation-name', 'light-hint', {
      pseudo: 'after',
    });
  });

  test('larger default text leaves room for the replay target', async ({
    page,
  }) => {
    const input = await page.context().newCDPSession(page);
    await input.send('Page.setFontSizes', { fontSizes: { standard: 20 } });
    await visit(page, '/about');
    const replay = page.getByRole('button', {
      name: 'Tea hills, Sylhet — Grow the hills again',
    });
    await replay.scrollIntoViewIfNeeded();
    const left = page.locator('[data-chip="left"]');
    const end = await left.evaluate((el) => el.getBoundingClientRect().right);
    expect(
      await replay.evaluate((el) => el.getBoundingClientRect().left)
    ).toBeGreaterThan(end + 8);
    await expect(replay.locator('span')).toBeHidden();
    await replay.tap();
    await expect(page.locator('footer [data-hills]')).toHaveAttribute(
      'data-hills',
      'growing'
    );
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('[data-chip="right"]')).toBeHidden();
    await expect(left).toBeVisible();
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
    const star = page.getByTestId('shooting-star');
    for (const x of [10, 380]) {
      await hills.tap({ position: { x, y: 10 } });
      await expect(star).toHaveAttribute('data-fly', '');
      const bounds = await star.evaluate((el) => {
        const animation = el.getAnimations()[0];
        animation.pause();
        // The star is brightest at 18% of its path.
        animation.currentTime =
          Number(animation.effect?.getTiming().duration) * 0.18;
        const rect = el.getBoundingClientRect();
        const top = el.parentElement?.getBoundingClientRect().top ?? 0;
        return { left: rect.left, right: rect.right, top: rect.top - top };
      });
      expect(bounds.left).toBeGreaterThanOrEqual(0);
      expect(bounds.right).toBeLessThanOrEqual(390);
      expect(bounds.top).toBeGreaterThanOrEqual(0);
    }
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
