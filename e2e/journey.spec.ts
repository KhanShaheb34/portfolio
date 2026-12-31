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
test('on a short phone the visible question starts without scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await opening(page);
  await page.keyboard.press('Escape');
  await settled(page);
  const question = page.getByText('Who are you?');
  await expect(question).toBeInViewport({ ratio: 1 });
  await expect(question).toBeVisible();
  await expect(page.locator('[data-sent="0-0"]')).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);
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
for (const width of [390, 1440]) {
  test(`a fast scroll shows the whole conversation at once at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 850 });
    await opening(page);
    await page.keyboard.press('Escape');
    await settled(page);
    await expect(page.locator('[data-sent]').last()).toBeHidden();
    await page.mouse.wheel(0, 850);
    await expect(
      page.locator('[data-seg][data-state="w"], [data-note][data-state="w"]')
    ).toHaveCount(0, { timeout: 1000 });
    await expect(page.getByRole('button', { name: 'Replay' })).toBeAttached();
  });
}

test('a steady scroll that outruns the answers shows them all', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  await opening(page);
  await page.keyboard.press('Escape');
  await settled(page);
  for (let step = 0; step < 5; step += 1) {
    await page.mouse.wheel(0, 250);
    await page.waitForTimeout(450);
  }
  await expect(
    page.locator('[data-seg][data-state="w"], [data-note][data-state="w"]')
  ).toHaveCount(0, { timeout: 1000 });
});

test('a fast scroll counts from where the reader turned back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  await opening(page);
  await page.keyboard.press('Escape');
  await settled(page);
  // Down a little, a pause, back to the top, then quickly down.
  await page.evaluate(async () => {
    const wait = (ms: number) =>
      new Promise((resolve) => setTimeout(resolve, ms));
    window.scrollTo({ top: 500, behavior: 'instant' });
    await wait(600);
    window.scrollTo({ top: 0, behavior: 'instant' });
    await wait(100);
    window.scrollTo({ top: 650, behavior: 'instant' });
  });
  await expect(
    page.locator('[data-seg][data-state="w"], [data-note][data-state="w"]')
  ).toHaveCount(0, { timeout: 1000 });
});

test('a slow scroll keeps the conversation playing', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  await opening(page);
  await page.keyboard.press('Escape');
  await settled(page);
  for (let step = 0; step < 4; step += 1) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(250);
  }
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(400);
  await expect(page.locator('[data-sent]').last()).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Skip to notes' })
  ).toBeAttached();
});

test('the nav can open another page during the introduction', async ({
  page,
}) => {
  await opening(page);
  await page.getByRole('banner').getByText('Projects').click({ timeout: 1000 });
  await expect(page).toHaveURL('/projects');
  // Back returns to the page as it was left, without the opening again.
  await page.goBack();
  await expect(page.locator('.home-hero h1')).toBeVisible();
  await expect(page.locator('html[data-journey]')).toHaveCount(0);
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
  test('every link stays reachable when the scripts fail to download', async ({
    page,
  }) => {
    await page.route('**/_next/static/**/*.js', (route) => route.abort());
    await page.goto('/about');
    const header = page.getByRole('banner');
    await expect(header.getByRole('link', { name: 'Projects' })).toBeVisible({
      timeout: 8000,
    });
    await expect(header.getByRole('link', { name: 'Resume' })).toBeVisible();
    await expect(header.getByRole('button', { name: 'Menu' })).toBeHidden();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(375);
  });

  test('a link focused in the fallback row keeps focus when the scripts arrive late', async ({
    page,
  }) => {
    await page.route('**/_next/static/**/*.js', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 6500));
      await route.continue();
    });
    await page.goto('/about', { waitUntil: 'commit' });
    const header = page.getByRole('banner');
    const projects = header.getByRole('link', { name: 'Projects' });
    await expect(projects).toBeVisible({ timeout: 8000 });
    await projects.focus();
    await expect(page.locator('html[data-app]')).toBeAttached({
      timeout: 15_000,
    });
    await expect(page.locator('html[data-static]')).toHaveCount(0);
    await expect(projects).toBeVisible();
    await expect(projects).toBeFocused();
  });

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
  test(`each ridge moves separately and the opening keeps the footer scale at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.addInitScript(() => localStorage.setItem('theme', 'day'));
    await page.clock.setFixedTime(new Date('2026-12-12T12:10:00Z'));
    await opening(page);
    const scene = page.locator('.journey-hills');
    const footer = page.locator('footer canvas[data-sky]');
    await expect(scene).toHaveAttribute('data-hills', 'grown');
    // The top of the picture (including the sun) must match pixel for pixel.
    // Below this the separate planes include extra rows behind each crest.
    const picture = (el: HTMLElement) => {
      const { width: w, height: h } = el.getBoundingClientRect();
      const canvas =
        el instanceof HTMLCanvasElement
          ? el
          : el.querySelector<HTMLCanvasElement>('[data-ridge="0"]');
      const data = canvas
        ?.getContext('2d')
        ?.getImageData(0, 0, canvas.width, Math.floor(h * 0.3)).data;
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
    const planes = page.locator('.journey-ridge canvas[data-ridge]');
    const positions = () =>
      planes.evaluateAll((nodes) =>
        nodes.map((n) => n.getBoundingClientRect().top)
      );
    const start = await positions();
    // The nearest terrace falls below the desktop crop.
    expect(start).toHaveLength(width === 390 ? 10 : 9);
    expect((start.at(0) ?? 850) + intro.h).toBeLessThan(850 - 120);
    await page.waitForTimeout(500);
    expect(await positions()).toEqual(start);
    await expect
      .poll(async () => {
        const offsets = (await positions()).map(
          (y, i) => y - (start.at(i) ?? 0)
        );
        return (
          offsets.length === start.length &&
          offsets.every((dy, i) => dy > (i ? (offsets.at(i - 1) ?? 0) + 1 : 1))
        );
      })
      .toBe(true);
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

const NEAR_THE_END = 0.95;
const DEEP_IN_THE_PAGE = 400;
const CLOSE_ENOUGH = 60;

/** Record every position the playhead is seen at and whether the opening ran. */
async function watchArrival(page: Page) {
  await page.addInitScript(() => {
    const seen: number[] = [];
    Object.assign(window, { playheadSeen: seen, openingSeen: false });
    const sample = () => {
      const head = document.querySelector<HTMLElement>('[data-playhead]');
      const track = head?.parentElement;
      if (head && track && track.clientWidth > 0 && head.offsetParent) {
        seen.push(
          Number.parseFloat(getComputedStyle(head).left) / track.clientWidth
        );
      }
      if (document.documentElement.dataset.journey) {
        Object.assign(window, { openingSeen: true });
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
}

async function arrival(page: Page) {
  return await page.evaluate(() => {
    const w = window as unknown as {
      playheadSeen: number[];
      openingSeen: boolean;
    };
    const lowest = Math.min(...w.playheadSeen);
    if (!Number.isFinite(lowest)) {
      throw new Error('No valid playhead position was recorded');
    }
    return { lowest, opening: w.openingSeen };
  });
}

async function finishedHome(page: Page) {
  await page.goto('/');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Skip to notes' }).click();
  await expect(page.getByRole('button', { name: 'Replay' })).toBeVisible();
}

test('a link to a section opens with the playhead already at the end', async ({
  page,
}) => {
  await watchArrival(page);
  await page.goto('/#notes');
  await expect(page.locator('[data-convo-live]')).toBeAttached();
  await page.waitForTimeout(600);
  expect((await arrival(page)).lowest).toBeGreaterThan(NEAR_THE_END);
});

test.describe('coming back', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('Back from another page skips the opening and keeps the place', async ({
    page,
  }) => {
    await finishedHome(page);
    // A project link far enough down that following it does not scroll.
    const link = page.locator(
      '[data-convo-root] a[href="/projects/gg"]:visible'
    );
    await link.first().scrollIntoViewIfNeeded();
    const place = await page.evaluate(() => scrollY);
    expect(place).toBeGreaterThan(DEEP_IN_THE_PAGE);
    await link.first().click();
    await page.waitForURL('**/projects/gg');
    await page.evaluate(() => {
      Object.assign(window, { openingSeen: false });
      new MutationObserver(() => {
        if (document.documentElement.dataset.journey) {
          Object.assign(window, { openingSeen: true });
        }
      }).observe(document.documentElement, { attributes: true });
    });
    await page.goBack();
    await expect(page.getByRole('button', { name: 'Replay' })).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => scrollY))
      .toBeGreaterThan(place - CLOSE_ENOUGH);
    expect(await page.evaluate(() => scrollY)).toBeLessThan(
      place + CLOSE_ENOUGH
    );
    expect(
      await page.evaluate(
        () => (window as unknown as { openingSeen: boolean }).openingSeen
      )
    ).toBe(false);
    await expect(page.locator('#notes [data-entry]').last()).toBeVisible();

    // Arriving by a link is a new visit: the transcript plays again, but
    // the opening belongs to the page load and stays away.
    await page
      .getByRole('banner')
      .getByRole('link', { name: 'Projects' })
      .click();
    await page.waitForURL('**/projects');
    await page
      .getByRole('banner')
      .getByRole('link', { name: 'Shakirul Hasan Khan' })
      .click();
    await expect(
      page.getByRole('button', { name: 'Skip to notes' })
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => (window as unknown as { openingSeen: boolean }).openingSeen
      )
    ).toBe(false);
  });

  test('Back across a full page load shows the finished page', async ({
    page,
  }) => {
    await watchArrival(page);
    await finishedHome(page);
    await page.goto('/about');
    await page.goBack();
    await expect(page.locator('[data-convo-live]')).toBeAttached();
    await page.waitForTimeout(600);
    const seen = await arrival(page);
    expect(seen.opening).toBe(false);
    expect(seen.lowest).toBeGreaterThan(NEAR_THE_END);
    await expect(page.locator('#notes [data-entry]').last()).toBeVisible();
  });
});

async function openProjects(page: Page) {
  const header = page.getByRole('banner');
  const menu = header.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) {
    await menu.click();
  }
  await header.getByRole('link', { name: 'Projects' }).click();
  await page.waitForURL('**/projects');
}

async function followHomeLink(page: Page) {
  await page
    .getByRole('banner')
    .getByRole('link', { name: 'Shakirul Hasan Khan' })
    .click();
  await page.waitForURL('/');
  await settled(page);
}

/** Note whether the opening shows at any point from now on, on this page load. */
async function watchOpening(page: Page) {
  await page.evaluate(() => {
    Object.assign(window, { openingShown: false });
    new MutationObserver(() => {
      if (document.documentElement.dataset.journey) {
        Object.assign(window, { openingShown: true });
      }
    }).observe(document.documentElement, { attributes: true });
  });
}
const openingShown = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { openingShown: boolean }).openingShown
  );

test('the opening plays once per page load, not on links between pages', async ({
  page,
}) => {
  await page.goto('/about');
  await watchOpening(page);
  await followHomeLink(page);
  await expect(page.getByText('Who are you?')).toBeVisible();
  expect(await openingShown(page)).toBe(false);

  // A refresh is a new load: the hills come back.
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-journey', 'playing');
});

test('a second visit to home in the same load skips the opening', async ({
  page,
}) => {
  await opening(page);
  await page.keyboard.press('Escape');
  await settled(page);
  await openProjects(page);
  await watchOpening(page);
  await followHomeLink(page);
  expect(await openingShown(page)).toBe(false);
});

test('a direct notes link selects the visible phone panel below the tabs', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#notes');
  await settled(page);
  await expect(
    page.getByRole('button', { name: 'Notes · 14' })
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#notes h2')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#notes [data-entry]').last()).toBeVisible();
  await expect(page.locator('[data-col="transcript"]')).toBeHidden();
});

test('a notes fragment on an open phone page can go Back to the transcript', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await opening(page);
  await page.evaluate(() => {
    location.hash = 'notes';
  });
  await expect(page.locator('#notes h2')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Replay' })).toBeVisible();
  await page.goBack();
  await expect(page.locator('[data-col="transcript"]')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Skip to notes' })
  ).toBeVisible();
  await expect(page.locator('html[data-journey]')).toHaveCount(0);
});

for (const legacy of [false, true]) {
  test(`phone visits restore separate tabs and positions ${legacy ? 'without the Navigation API' : 'with the Navigation API'}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    if (legacy) {
      await page.addInitScript(() =>
        Object.defineProperty(window, 'navigation', { value: undefined })
      );
    }
    await finishedHome(page);
    await openProjects(page);
    await followHomeLink(page);
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.getByRole('slider').press('PageUp');
    const time = await page.getByRole('slider').inputValue();
    await page.goBack();
    await expect(page).toHaveURL('/projects');
    await page.goBack();
    await expect(page.locator('#notes h2')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Replay' })).toBeVisible();
    await page.goForward();
    await expect(page).toHaveURL('/projects');
    await page.goForward();
    await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
    await expect(page.getByRole('slider')).toHaveValue(time);
    await expect(page.locator('#notes')).toBeHidden();
    await expect(page.locator('html[data-journey]')).toHaveCount(0);
  });
}

test('without the Navigation API a notes fragment survives Back and Forward', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'navigation', { value: undefined })
  );
  await page.goto('/');
  await page.keyboard.press('Escape');
  await settled(page);
  await page.evaluate(() => {
    Object.assign(window, { sameLoad: true });
    location.hash = 'notes';
  });
  await page.getByRole('button', { name: 'Listen', exact: true }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.goBack();
  await expect(page).toHaveURL('/');
  await page.goForward();
  await expect(page).toHaveURL('/#notes');
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
  // The router reloads the page for a history entry it does not recognise.
  expect(
    await page.evaluate(
      () => (window as unknown as { sameLoad?: boolean }).sameLoad
    )
  ).toBe(true);
});

test('silent replay excludes the time spent reading a project', async ({
  page,
}) => {
  await finishedHome(page);
  await page.getByRole('button', { name: 'Replay' }).click();
  const progress = () =>
    page
      .locator('[data-playhead]')
      .evaluate((el) => Number.parseFloat(el.style.left));
  await expect.poll(progress).toBeGreaterThan(1);
  const leaving = await progress();
  await openProjects(page);
  // Simulate a long read on Projects without slowing the suite down.
  await page.evaluate(() => {
    const start = performance.now.bind(performance);
    performance.now = () => start() + 60_000;
  });
  await page.goBack();
  await settled(page);
  expect(await progress()).toBeLessThan(leaving + 10);
  await expect.poll(progress).toBeGreaterThan(leaving + 2);
});

test('time spent buffering is never added to the paused position on Back', async ({
  page,
}) => {
  // Keep the first request pending until after returning.
  let release: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/conversation-mix.mp3', async (route) => {
    await pending;
    await route.continue();
  });
  try {
    await opening(page);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await page.waitForTimeout(1300);
    await openProjects(page);
    await page.goBack();
    await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
    await expect(page.getByRole('slider')).toHaveValue('0');
    await expect(page.getByTestId('elapsed')).toHaveText('0:00 / 1:49');
  } finally {
    release?.();
  }
});
