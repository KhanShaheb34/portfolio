import { expect, type Page, test } from '@playwright/test';

const PHOTOS = 13;
/** Rounding of a photo's height to whole pixels. */
const ROUNDING = 1.5;
/** Long enough for a scroll to show, if there is going to be one. */
const SETTLE_MS = 400;
const TITLE = 'What do you see out there?';
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 900, height: 1000 },
  { width: 1440, height: 900 },
];

const wall = (page: Page) => page.locator('main a[data-photo]');

type Box = { ratio: number; own: number; top: number; height: number };

/** Each photo's drawn shape beside its own, row by row. */
function rowsOf(page: Page): Promise<Box[][]> {
  return page.locator('[data-photo-row]').evaluateAll((rows) =>
    rows.map((row) =>
      [...row.querySelectorAll('img')].map((img) => {
        const box = img.getBoundingClientRect();
        return {
          ratio: box.width / box.height,
          own:
            Number(img.getAttribute('width')) /
            Number(img.getAttribute('height')),
          top: box.top,
          height: box.height,
        };
      })
    )
  );
}

for (const size of WIDTHS) {
  test(`photos keep their shape and line up at ${size.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.goto('/photos');
    await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
    await expect(wall(page)).toHaveCount(PHOTOS);
    const rows = await rowsOf(page);
    for (const box of rows.flat()) {
      expect(Math.abs(box.ratio - box.own)).toBeLessThan(0.02);
    }
    // Photos that start on the same line end on the same line.
    for (const row of rows) {
      for (const box of row) {
        const beside = row.filter((other) => other.top === box.top);
        const heights = beside.map((other) => other.height);
        expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(
          ROUNDING
        );
      }
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test(`an enlarged photo and its buttons fit at ${size.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.goto('/photos');
    const dialog = page.getByRole('dialog');
    // A wide one, then an upright one.
    await wall(page).first().click();
    await expect(dialog.getByRole('img')).toBeInViewport({ ratio: 1 });
    await dialog.getByRole('button', { name: 'Next' }).click();
    await expect(dialog.getByText(`2 of ${PHOTOS}`)).toBeVisible();
    await expect(dialog.getByRole('img')).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeInViewport({
      ratio: 1,
    });
  });
}

test('on a phone two uprights share a line and a wide one has its own', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/photos');
  await expect(wall(page)).toHaveCount(PHOTOS);
  const lines = (await rowsOf(page)).map((row) => {
    const tops = row.map((box) => box.top);
    return [...new Set(tops)].map(
      (top) => tops.filter((other) => other === top).length
    );
  });
  expect(lines).toEqual([
    [1, 1],
    [2, 1],
    [1, 1],
    [1, 1],
    [2, 2],
  ]);
});

test('the page behind an enlarged photo stays where it was', async ({
  page,
}) => {
  await page.goto('/photos');
  const scrolled = () => page.evaluate(() => window.scrollY);
  await wall(page).nth(2).scrollIntoViewIfNeeded();
  await wall(page).nth(2).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const before = await scrolled();
  await page.mouse.move(600, 300);
  await page.mouse.wheel(0, 550);
  await page.waitForTimeout(SETTLE_MS);
  expect(await scrolled()).toBe(before);
  // And it moves again once the photo is closed.
  await page.keyboard.press('Escape');
  await page.mouse.wheel(0, 300);
  await expect.poll(scrolled).toBeGreaterThan(before);
});

test('the photos on either side are ready before they are asked for', async ({
  page,
}) => {
  await page.goto('/photos');
  const large = page
    .getByRole('dialog', { includeHidden: true })
    .locator('img');
  // Nothing large is fetched until a photo is opened.
  await expect(large).toHaveCount(0);
  await wall(page).first().click();
  await expect(large).toHaveCount(3);
  await expect
    .poll(() =>
      large.evaluateAll((all) =>
        all.every((img) => (img as HTMLImageElement).naturalWidth > 0)
      )
    )
    .toBe(true);
  // Only the one asked for is shown and read out.
  await expect(page.getByRole('dialog').getByRole('img')).toHaveCount(1);
});

test('arrow keys go through the photos, round the ends, and focus follows', async ({
  page,
}) => {
  await page.goto('/photos');
  await wall(page).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(`1 of ${PHOTOS}`)).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(dialog.getByText(`${PHOTOS} of ${PHOTOS}`)).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(dialog.getByText(`2 of ${PHOTOS}`)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(wall(page).nth(1)).toBeFocused();
});

test('a click beside an enlarged photo closes it, a click on it does not', async ({
  page,
}) => {
  await page.goto('/photos');
  await wall(page).nth(1).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('img').click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(4, 200);
  await expect(dialog).toBeHidden();
});

test('a photo left enlarged works again after Back and Forward', async ({
  page,
}) => {
  await page.goto('/about');
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Photography' })
    .click();
  await page.waitForURL('**/photos');
  await wall(page).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.goBack();
  await page.waitForURL('**/about');
  await page.goForward();
  await page.waitForURL('**/photos');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await wall(page).first().click();
  await expect(dialog).toBeVisible();
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('a swipe goes to the next photo and back', async ({ page }) => {
    await page.goto('/photos');
    await wall(page).first().tap();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const touch = await page.context().newCDPSession(page);
    const swipe = async (from: number, to: number) => {
      const at = (x: number) => ({ touchPoints: [{ x, y: 400 }] });
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        ...at(from),
      });
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        ...at((from + to) / 2),
      });
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        ...at(to),
      });
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
    };
    await swipe(300, 100);
    await expect(dialog.getByText(`2 of ${PHOTOS}`)).toBeVisible();
    await swipe(100, 300);
    await expect(dialog.getByText(`1 of ${PHOTOS}`)).toBeVisible();
  });
});

test('Instagram is linked from the page, and the menu does not list it', async ({
  page,
}) => {
  await page.goto('/photos');
  await expect(
    page.getByRole('link', { name: 'More on Instagram' })
  ).toHaveAttribute('href', 'https://www.instagram.com/_khanshaheb/');
  await expect(
    page.getByRole('banner').locator('a[href="/photos"]')
  ).toHaveCount(0);
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });
  test('every photo is there and opens as a plain link', async ({
    page,
    request,
  }) => {
    // Without scripts every photo loads at once, and `next start` never
    // finishes an image whose first request was cancelled, as a test that
    // leaves the page early does. So this one does not wait for the photos.
    await page.goto('/photos', { waitUntil: 'domcontentloaded' });
    await expect(wall(page)).toHaveCount(PHOTOS);
    const href = (await wall(page).first().getAttribute('href')) ?? '';
    expect((await request.get(href)).status()).toBe(200);
  });
});
