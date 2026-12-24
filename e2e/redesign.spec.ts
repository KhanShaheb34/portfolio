import { expect, type Page, test } from '@playwright/test';

const TEA_HILLS = /Tea hills near Sylhet/;
const FOOTER_PATHS = [
  '/',
  '/projects',
  '/work/ramble',
  '/posts/why-not-px',
  '/nope',
];
const FOOTER_WORDS = {
  home: ['End of transcript', 'Thanks for listening.'],
  page: ['End of notes', 'Thanks for reading.'],
};
const SITEMAP_LOC = /<loc>([^<]+)<\/loc>/g;
const WORK_URL = /\/work$/;
const ABOUT_URL = /\/about$/;
/** How many times the steady speed the playhead may reach between two samples. */
const BURST = 2.5;
const MIN_CARD_BYTES = 10_000;
const MAX_CARD_BYTES = 300_000;
const SCRIPT_CHUNK = /\/_next\/static\/.*\.js(\?.*)?$/;
const NOTES_TAB = /^Notes · \d+$/;
const DARK = /dark/;
const NIGHT_SKY = /night-sky/;
const TOGGLE = /^Look of the site/;
const LOOK_NAME = {
  morning: 'Morning',
  day: 'Day',
  evening: 'Evening',
  night: 'Night',
} as const;
const FOLLOW = 'Follow the clock';
const WORD_BY_WORD = /^f+w+$/;
const ALL_SAID = /^f+$/;
const NONE_SAID = /^w+$/;
const JUST_STARTED = /^0:0\d \/ 1:49$/;
const SHORT_HEX = /^#(.)(.)(.)$/;
const TIMES = ['morning', 'day', 'evening', 'night'] as const;
type TimeOfDay = (typeof TIMES)[number];
const ZONE = 'Asia/Dhaka';
/** A moment on one fixed day in that zone. */
const clockAt = (hhmm: string) => new Date(`2026-12-08T${hhmm}:00+06:00`);
const ASK_LABEL = 'Your turn. Ask something.';
const NOT_RECORDED = /ph-no-capture/;
const OUT_OF_SCOPE =
  "I don't have an answer to that one. Ask me something else, or write to hi@shakirul.com.";
const SLOW_REPLY_MS = 500;
const AWAY_REPLY_MS = 1500;
const STALL_TIMEOUT_MS = 15_000;
const SLOW_START_TIMEOUT_MS = 20_000;
const PAST_FALLBACK_MS = 2500;
const SHORT_WINDOW = { width: 1366, height: 400 };
const ONE_SCREEN = 600;
const UNTOUCHED_CANVAS = 300;
const QUICK_MS = 600;
const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;
const HTTP_SERVER_ERROR = 500;
const HTTP_TOO_MANY = 429;
const HTTP_UNAVAILABLE = 503;
const TWELVE_THINGS = /^Twelve things so far\./;
const EIGHT_ROLES = /^Eight roles since 2020\./;
const MINUTE = /^\d+$/;
/** Long enough for the hills (2.8 s) and then the clouds (1.1 s) to grow. */
const GROWN = { timeout: 12_000 };
const MINUTE_OR_TIME = /^(morning|day|evening|night)$/;
const UNDER_SUN = /with the sun/;
const UNDER_MOON = /crescent moon and stars/;

/** A request that is never answered. */
const hang = () =>
  new Promise<void>(() => {
    // Never settles.
  });

/** Is the voice silent right now? */
const voicePaused = (page: Page) =>
  page.locator('audio').evaluate((a: HTMLAudioElement) => a.paused);

/** Wait until the voice has really started. */
const voiceStarted = (page: Page) =>
  expect
    .poll(() =>
      page.locator('audio').evaluate((a: HTMLAudioElement) => a.currentTime)
    )
    .toBeGreaterThan(0);

/** The time of day the page is showing. */
const shownTime = (page: Page) =>
  page.evaluate(() => document.documentElement.dataset.time ?? '');

/** Open the look picker and choose one of its five options. */
const pickLook = async (page: Page, name: string): Promise<void> => {
  const button = page.getByRole('button', { name: TOGGLE });
  if ((await button.getAttribute('aria-expanded')) !== 'true') {
    await button.click();
  }
  await page.getByRole('radio', { name, exact: true }).check();
  await page.keyboard.press('Escape');
};

/** Choose this time of day in the look picker. */
const switchTo = async (page: Page, time: TimeOfDay): Promise<void> => {
  await pickLook(page, LOOK_NAME[time]);
  await expect.poll(() => shownTime(page)).toBe(time);
};

/** Open a page as a visitor who chose this time of day on an earlier visit. */
const openWithChoice = async (page: Page, stored: string, path: string) => {
  await page.addInitScript((value) => {
    window.localStorage.setItem('theme', value);
  }, stored);
  await page.goto(path);
};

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
  test.use({ timezoneId: ZONE });

  test('with storage blocked, a chosen time is kept when the clock ticks', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const blocked = () => {
        throw new DOMException('Storage is blocked', 'SecurityError');
      };
      Storage.prototype.getItem = blocked;
      Storage.prototype.setItem = blocked;
    });
    await page.clock.install({ time: clockAt('12:00') });
    await page.goto('/about');
    await expect.poll(() => shownTime(page)).toBe('day');
    await switchTo(page, 'evening');
    // The page checks the clock once a minute; the choice has to outlast it.
    await page.clock.fastForward('01:05');
    await page.clock.fastForward('01:05');
    expect(await shownTime(page)).toBe('evening');
  });

  test("a first visit follows the visitor's clock, night included", async ({
    browser,
  }) => {
    const firstVisitAt = async (hhmm: string) => {
      // With the system in light mode, the clock decides.
      const context = await browser.newContext({
        colorScheme: 'light',
        timezoneId: ZONE,
      });
      const page = await context.newPage();
      await page.clock.setFixedTime(clockAt(hhmm));
      await page.goto('/about');
      const seen = {
        time: await shownTime(page),
        dark: await page.evaluate(() =>
          document.documentElement.classList.contains('dark')
        ),
      };
      await context.close();
      return seen;
    };
    expect(await firstVisitAt('07:00')).toEqual({
      time: 'morning',
      dark: false,
    });
    expect(await firstVisitAt('12:00')).toEqual({ time: 'day', dark: false });
    expect(await firstVisitAt('17:00')).toEqual({
      time: 'evening',
      dark: false,
    });
    expect(await firstVisitAt('23:00')).toEqual({ time: 'night', dark: true });
    expect(await firstVisitAt('03:00')).toEqual({ time: 'night', dark: true });
  });

  test('a first visit with the system in dark mode gets night, whatever the hour', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      colorScheme: 'dark',
      timezoneId: ZONE,
    });
    const page = await context.newPage();
    await page.clock.install({ time: clockAt('12:00') });
    await page.goto('/about');
    await expect(page.locator('html')).toHaveAttribute('data-time', 'night');
    await expect(page.locator('html')).toHaveClass(DARK);
    // The once-a-minute check must not hand the page back to the clock.
    await page.clock.fastForward('01:05');
    await page.clock.fastForward('01:05');
    expect(await shownTime(page)).toBe('night');
    // The system goes light while the page is open: now the clock decides.
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => shownTime(page)).toBe('day');
    await context.close();
  });

  test('"Follow the clock" forgets the choice and follows again', async ({
    page,
  }) => {
    await page.clock.install({ time: clockAt('15:58') });
    await page.goto('/about');
    const button = page.getByRole('button', { name: TOGGLE });
    await expect(button).toHaveAttribute('data-following', 'true');
    await switchTo(page, 'evening');
    await expect(button).toHaveAttribute('data-following', 'false');
    expect(
      await page.evaluate(() => window.localStorage.getItem('theme'))
    ).toBe('evening');
    await pickLook(page, FOLLOW);
    // Back to day: what the clock says at 15:58.
    await expect.poll(() => shownTime(page)).toBe('day');
    await expect(button).toHaveAttribute('data-following', 'true');
    expect(
      await page.evaluate(() => window.localStorage.getItem('theme'))
    ).toBeNull();
    // Four o'clock comes, and the page moves on to evening by itself.
    await page.clock.fastForward('01:05');
    await page.clock.fastForward('01:05');
    await expect.poll(() => shownTime(page)).toBe('evening');
  });

  test('following again on another page is kept when going back', async ({
    page,
  }) => {
    await page.clock.install({ time: clockAt('15:58') });
    await page.goto('/about');
    await switchTo(page, 'morning');
    // On to another page without a reload, follow the clock there, come back.
    await page
      .getByRole('navigation')
      .first()
      .getByRole('link', { name: 'Work', exact: true })
      .click();
    await expect(page).toHaveURL(WORK_URL);
    await pickLook(page, FOLLOW);
    await expect.poll(() => shownTime(page)).toBe('day');
    await page.goBack();
    await expect(page).toHaveURL(ABOUT_URL);
    await expect(
      page.getByRole('button', { name: TOGGLE }).first()
    ).toHaveAttribute('data-following', 'true');
    // Four o'clock comes, and this page moves on to evening too.
    await page.clock.fastForward('01:05');
    await page.clock.fastForward('01:05');
    await expect.poll(() => shownTime(page)).toBe('evening');
  });

  test('with storage blocked, the next page still says a look was chosen', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const blocked = () => {
        throw new DOMException('Storage is blocked', 'SecurityError');
      };
      Storage.prototype.getItem = blocked;
      Storage.prototype.setItem = blocked;
      Storage.prototype.removeItem = blocked;
    });
    await page.clock.install({ time: clockAt('12:00') });
    await page.goto('/about');
    await switchTo(page, 'evening');
    await page
      .getByRole('navigation')
      .first()
      .getByRole('link', { name: 'Work', exact: true })
      .click();
    await expect(page).toHaveURL(WORK_URL);
    const button = page.getByRole('button', { name: TOGGLE });
    await expect(button).toHaveAttribute('data-time-toggle', 'evening');
    await expect(button).toHaveAttribute('data-following', 'false');
    // And following can be turned back on from here.
    await pickLook(page, FOLLOW);
    await expect.poll(() => shownTime(page)).toBe('day');
    await expect(button).toHaveAttribute('data-following', 'true');
  });

  test('the look the clock gives can be chosen and kept', async ({ page }) => {
    await page.clock.install({ time: clockAt('15:58') });
    await page.goto('/about');
    await switchTo(page, 'day');
    expect(
      await page.evaluate(() => window.localStorage.getItem('theme'))
    ).toBe('day');
    // Four o'clock comes and goes: day was chosen, so day stays.
    await page.clock.fastForward('01:05');
    await page.clock.fastForward('01:05');
    expect(await shownTime(page)).toBe('day');
  });

  test('coming back to the tab catches up with the clock at once', async ({
    page,
  }) => {
    await page.clock.install({ time: clockAt('18:58') });
    await page.goto('/about');
    await expect.poll(() => shownTime(page)).toBe('evening');
    const setHidden = (hidden: boolean) =>
      page.evaluate((value) => {
        Object.defineProperty(document, 'hidden', {
          configurable: true,
          get: () => value,
        });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await setHidden(true);
    await page.clock.fastForward('03:00');
    expect(await shownTime(page)).toBe('evening');
    // No minute passes between coming back and the check.
    await page.clock.pauseAt(clockAt('19:02'));
    await setHidden(false);
    expect(await shownTime(page)).toBe('night');
  });

  test('the button shows the right icon before scripts run', async ({
    page,
    request,
  }) => {
    // All four icons are in the page as served; styles pick one.
    const served = await (await request.get('/about')).text();
    for (const time of TIMES) {
      expect(served).toContain(`data-time-icon="${time}"`);
    }
    await openWithChoice(page, 'night', '/about');
    const shown = await page.evaluate(() =>
      [...document.querySelectorAll<SVGElement>('[data-time-icon]')]
        .filter((icon) => getComputedStyle(icon).display !== 'none')
        .map((icon) => icon.dataset.timeIcon)
    );
    expect(shown).toEqual(['night']);
  });

  test('the picker offers the four looks and following the clock', async ({
    page,
  }) => {
    await page.clock.setFixedTime(clockAt('07:00'));
    await page.goto('/about');
    const html = page.locator('html');
    const button = page.getByRole('button', { name: TOGGLE });
    await expect(html).toHaveAttribute('data-time', 'morning');
    await expect(button).toHaveAccessibleName(
      'Look of the site: morning, following the clock'
    );
    await expect(button).toHaveAttribute('data-time-toggle', 'morning');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('radio')).toHaveCount(0);

    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    const options = page.getByRole('radio');
    await expect(options).toHaveCount(5);
    await expect(page.getByRole('radio', { name: FOLLOW })).toBeChecked();

    await page.getByRole('radio', { name: 'Evening' }).check();
    await expect(html).toHaveAttribute('data-time', 'evening');
    await expect(html).not.toHaveClass(DARK);
    // The picker stays open, so the looks can be tried one after another.
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await page.getByRole('radio', { name: 'Night' }).check();
    await expect(html).toHaveAttribute('data-time', 'night');
    await expect(html).toHaveClass(DARK);
    await expect(button).toHaveAccessibleName('Look of the site: night');
    await expect(button).toHaveAttribute('data-time-toggle', 'night');

    // Escape closes it and gives the focus back to the button.
    await page.keyboard.press('Escape');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toBeFocused();
    await expect(page.getByRole('radio')).toHaveCount(0);
  });

  test('the picker works from the keyboard and closes on a click elsewhere', async ({
    page,
  }) => {
    await page.clock.setFixedTime(clockAt('12:00'));
    await page.goto('/about');
    const button = page.getByRole('button', { name: TOGGLE });
    await button.focus();
    await page.keyboard.press('Enter');
    // Focus lands on the option in force; arrows move through the looks.
    await expect(page.getByRole('radio', { name: FOLLOW })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('radio', { name: 'Morning' })).toBeChecked();
    await expect.poll(() => shownTime(page)).toBe('morning');
    await page.getByRole('heading', { level: 1 }).click();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(await shownTime(page)).toBe('morning');
  });

  test('theme choice survives a reload, whatever the clock says', async ({
    page,
  }) => {
    await page.clock.setFixedTime(clockAt('12:00'));
    await page.goto('/about');
    await switchTo(page, 'night');
    await expect(page.locator('html')).toHaveClass(DARK);
    expect(
      await page.evaluate(() => window.localStorage.getItem('theme'))
    ).toBe('night');
    await page.reload();
    await expect(page.locator('html')).toHaveClass(DARK);
    await expect(page.locator('html')).toHaveAttribute('data-time', 'night');

    await switchTo(page, 'morning');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-time', 'morning');
  });

  test('a stored dark or light from before reads as night or day', async ({
    browser,
  }) => {
    const returning = async (stored: string, hhmm: string) => {
      const context = await browser.newContext({ timezoneId: ZONE });
      const page = await context.newPage();
      await page.clock.setFixedTime(clockAt(hhmm));
      await openWithChoice(page, stored, '/about');
      const time = await shownTime(page);
      await context.close();
      return time;
    };
    expect(await returning('dark', '12:00')).toBe('night');
    expect(await returning('light', '23:00')).toBe('day');
    // Anything else stored is ignored, and the clock decides.
    expect(await returning('purple', '17:00')).toBe('evening');
  });

  test('page renders when storage is blocked', async ({ page }) => {
    await page.clock.setFixedTime(clockAt('12:00'));
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('blocked');
        },
      });
    });
    await page.goto('/about');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // The clock still picks the time, and the button still works for this page.
    await expect(page.locator('html')).toHaveAttribute('data-time', 'day');
    await switchTo(page, 'night');
    await expect(page.locator('html')).toHaveClass(DARK);
  });

  test('each time of day has its own page colours, all readable', async ({
    browser,
  }) => {
    const coloursOf = async (time: TimeOfDay) => {
      const context = await browser.newContext({ timezoneId: ZONE });
      const page = await context.newPage();
      await openWithChoice(page, time, '/');
      const colours = await page.evaluate((shortHex) => {
        const short = new RegExp(shortHex);
        const style = getComputedStyle(document.documentElement);
        // The build shortens #ffffff to #fff; read both as six digits.
        const read = (name: string) =>
          style.getPropertyValue(name).trim().replace(short, '#$1$1$2$2$3$3');
        const light = (hex: string) => {
          const n = Number.parseInt(hex.slice(1), 16);
          const [r, g, b] = [n / 65_536, (n / 256) % 256, n % 256].map((v) => {
            const c = Math.floor(v) / 255;
            return c <= 0.039_28 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
        };
        const contrast = (a: string, b: string) => {
          const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
          return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
        };
        const [bg, panel, field, ink, muted, acc] = [
          '--bg',
          '--panel',
          '--field',
          '--ink',
          '--muted',
          '--acc',
        ].map(read) as [string, string, string, string, string, string];
        return {
          bg,
          panel,
          field,
          acc,
          painted: getComputedStyle(document.body).backgroundColor,
          // WCAG AA for body text is 4.5 to 1.
          weakest: Math.min(
            contrast(ink, bg),
            contrast(ink, panel),
            contrast(ink, field),
            contrast(muted, bg),
            contrast(muted, panel)
          ),
        };
      }, SHORT_HEX.source);
      await context.close();
      return colours;
    };
    const [morning, day, evening, night] = await Promise.all(
      TIMES.map(coloursOf)
    );
    expect(morning).toMatchObject({
      bg: '#fbf4f2',
      panel: '#f4e9e6',
      field: '#fffcfb',
      painted: 'rgb(251, 244, 242)',
    });
    expect(day).toMatchObject({
      bg: '#fbfbfa',
      panel: '#f1f0ec',
      field: '#ffffff',
      painted: 'rgb(251, 251, 250)',
    });
    expect(evening).toMatchObject({
      bg: '#faf2e2',
      panel: '#f3e8d3',
      field: '#fffbf1',
      painted: 'rgb(250, 242, 226)',
    });
    expect(night).toMatchObject({
      bg: '#161514',
      painted: 'rgb(22, 21, 20)',
    });
    for (const colours of [morning, day, evening, night]) {
      expect(colours?.weakest).toBeGreaterThanOrEqual(4.5);
    }
    // Peach is the one accent, the same in all three light looks.
    expect(morning?.acc).toBe(day?.acc);
    expect(evening?.acc).toBe(day?.acc);
  });
});

test.describe('contrast', () => {
  /** WCAG contrast between two computed rgb() colours, worked out in the page. */
  const contrastOf = (page: Page, a: string, b: string) =>
    page.evaluate(
      ([one, two]) => {
        const light = (rgb: string) => {
          const [r, g, bl] = (rgb.match(/[\d.]+/g) ?? []).map((v) => {
            const c = Number(v) / 255;
            return c <= 0.039_28 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (bl ?? 0);
        };
        const [hi, lo] = [light(one ?? ''), light(two ?? '')].sort(
          (x, y) => y - x
        );
        return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
      },
      [a, b]
    );

  for (const time of TIMES) {
    test(`the keyboard focus ring stands out in the ${time} look`, async ({
      page,
    }) => {
      await openWithChoice(page, time, '/about');
      await page.keyboard.press('Tab');
      const { ring, bg, panel } = await page.evaluate(() => {
        const probe = document.createElement('i');
        probe.style.color = 'var(--panel)';
        document.body.append(probe);
        const colours = {
          ring: getComputedStyle(document.activeElement ?? document.body)
            .outlineColor,
          bg: getComputedStyle(document.body).backgroundColor,
          panel: getComputedStyle(probe).color,
        };
        probe.remove();
        return colours;
      });
      // WCAG asks 3 to 1 for a focus indicator against what is next to it.
      expect(await contrastOf(page, ring, bg)).toBeGreaterThanOrEqual(3);
      expect(await contrastOf(page, ring, panel)).toBeGreaterThanOrEqual(3);
    });
  }

  test('every colour in a code block is readable', async ({ page }) => {
    await page.goto('/posts/why-not-px');
    await expect(
      page.locator('pre code [class^="hljs-"]').first()
    ).toBeVisible();
    const pairs = await page.evaluate(() => {
      const seen = new Map<string, { text: string; back: string }>();
      for (const token of document.querySelectorAll('pre code, pre code *')) {
        const block = token.closest('pre');
        const back = getComputedStyle(block ?? token).backgroundColor;
        const text = getComputedStyle(token).color;
        seen.set(`${text}|${back}`, { text, back });
      }
      return [...seen.values()];
    });
    expect(pairs.length).toBeGreaterThan(3);
    for (const { text, back } of pairs) {
      expect(
        await contrastOf(page, text, back),
        `${text} on ${back}`
      ).toBeGreaterThanOrEqual(4.5);
    }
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
    // Only the top three carry a screenshot, and it opens the project.
    await expect(page.locator('article img')).toHaveCount(3);
    await page.getByRole('img', { name: 'gg graph' }).click({ force: true });
    await expect(page).toHaveURL('/projects/gg');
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

test.describe('site menu', () => {
  // A page inside a section marks the section, but is not that page itself.
  for (const [path, item, current] of [
    ['/about', 'About', 'page'],
    ['/photos', 'About', 'true'],
    ['/projects', 'Projects', 'page'],
    ['/projects/gg', 'Projects', 'true'],
    ['/work/ramble', 'Work', 'true'],
    ['/posts/why-not-px', 'Writing', 'true'],
  ] as const) {
    test(`${path} marks ${item} as ${current}`, async ({ page }) => {
      await page.goto(path);
      const marked = page.getByRole('banner').locator('[aria-current]');
      await expect(marked).toHaveText(item);
      await expect(marked).toHaveAttribute('aria-current', current);
    });
  }
});

test.describe('about', () => {
  test('hobbies that have somewhere to go are linked', async ({ page }) => {
    await page.goto('/about');
    await expect(
      page.getByRole('main').getByRole('link', { name: 'Photography' })
    ).toHaveAttribute('href', '/photos');
  });

  test('about answers come from the data file', async ({ page }) => {
    await page.goto('/about');
    await headingsVisible(page, [
      'Tell me about yourself.',
      'The short version?',
      'Where did you study?',
      'Have you published anything?',
      'Do you teach?',
      "And when you're not working?",
      'How do I reach you?',
    ]);
    await labelsVisible(page, [
      'Education',
      'Paper',
      'Teaching',
      'Certificates and awards',
      'Interests',
      'Reach',
    ]);
    await expect(
      page.locator('main a[href="https://x.com/shaakirul"]')
    ).toBeVisible();
  });
});

test.describe('writing', () => {
  test('writing lists posts and outside items', async ({ page }) => {
    await page.goto('/posts');
    await expect(
      page.getByRole('heading', { level: 1, name: 'What do you write about?' })
    ).toBeVisible();
    await expect(page.locator('article')).toHaveCount(3);
    await expect(
      page.getByRole('link', { name: "Montu Mia's System Design" }).first()
    ).toHaveAttribute('href', 'https://montumia.com');
    await expect(page.getByText('25 Nov 2025')).toBeVisible();
  });

  test('article shows its notes', async ({ page }) => {
    await page.goto('/posts/confusion-about-load-balancers');
    await labelsVisible(page, ['The short version', 'The analogy']);
    await expect(page.getByText('DNS picks the datacenter')).toBeVisible();
  });

  test('article without a summary hides the block', async ({ page }) => {
    await page.goto('/posts/mermaid-diagrams-demo');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(
      page.getByText('The short version', { exact: true })
    ).toHaveCount(0);
    await expect(page.locator('article svg').first()).toBeVisible();
  });
});

test.describe('scripts a page does not need', () => {
  /** Every script the page downloads while it loads, as text. */
  const scriptsOf = async (page: Page, path: string) => {
    const bodies: Promise<string>[] = [];
    page.on('response', (response) => {
      if (SCRIPT_CHUNK.test(response.url())) {
        bodies.push(response.text().catch(() => ''));
      }
    });
    await page.goto(path, { waitUntil: 'networkidle' });
    return (await Promise.all(bodies)).join('\n');
  };

  test('only a post with a diagram downloads the diagram engine', async ({
    page,
  }) => {
    expect(await scriptsOf(page, '/posts/why-not-px')).not.toContain('dagre');
    expect(await scriptsOf(page, '/posts/mermaid-diagrams-demo')).toContain(
      'dagre'
    );
    await expect(page.locator('.mermaid-container svg').first()).toBeVisible();
  });

  test('only a post with code downloads the code highlighter', async ({
    page,
  }) => {
    // A name from inside highlight.js itself, not from the code that calls it.
    const hasEngine = async (path: string) =>
      (await scriptsOf(page, path)).includes('classPrefix');
    expect(await hasEngine('/posts/confusion-about-load-balancers')).toBe(
      false
    );
    expect(await hasEngine('/posts/why-not-px')).toBe(true);
    await expect(
      page.locator('pre code [class^="hljs-"]').first()
    ).toBeVisible();
  });

  test('with no analytics key, the analytics library is not downloaded', async ({
    page,
  }) => {
    expect(await scriptsOf(page, '/about')).not.toContain('autocapture');
  });
});

test.describe('layout', () => {
  for (const width of [800, 900, 1030, 1280]) {
    for (const path of ['/', '/about', '/projects']) {
      test(`at ${width}px the notes sit beside the transcript on ${path}`, async ({
        page,
      }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        const rows = await page.evaluate(() =>
          [...document.querySelectorAll('[data-cols]')].map((row) => {
            const [left, right] = [...row.children].map((child) =>
              child.getBoundingClientRect()
            );
            return {
              beside: (left?.right ?? 0) <= (right?.left ?? 0),
              leftWidth: left?.width ?? 0,
              rightWidth: right?.width ?? 0,
            };
          })
        );
        expect(rows.length).toBeGreaterThan(0);
        for (const row of rows) {
          expect(row.beside).toBe(true);
          // Room to read in both: the notes are never squeezed to a sliver.
          expect(row.leftWidth).toBeGreaterThan(380);
          expect(row.rightWidth).toBeGreaterThan(230);
        }
        // Nothing pushes the page sideways (clouds off the edge are clipped).
        const sideways = await page.evaluate(() => {
          window.scrollTo(200, 0);
          return window.scrollX;
        });
        expect(sideways).toBe(0);
      });
    }
  }

  test("text follows the reader's own font size", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const sizes = () =>
      page.evaluate(() =>
        ['[data-col="transcript"] p', '[data-col="notes"]', '.lab'].map(
          (selector) =>
            Number.parseFloat(
              getComputedStyle(
                document.querySelector(selector) ?? document.body
              ).fontSize
            )
        )
      );
    const before = await sizes();
    // A reader who set their browser's text a quarter larger.
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '125%';
    });
    const after = await sizes();
    for (const [i, size] of before.entries()) {
      expect(after.at(i)).toBeCloseTo(size * 1.25, 1);
    }
  });

  test('on a phone, Tab reaches the look and menu buttons, then the open links', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/about');
    const focused = () =>
      page.evaluate(
        () =>
          document.activeElement?.getAttribute('aria-label') ??
          document.activeElement?.textContent ??
          ''
      );
    await page.keyboard.press('Tab');
    expect(await focused()).toBe('Shakirul Hasan Khan');
    await page.keyboard.press('Tab');
    expect(await focused()).toMatch(TOGGLE);
    await page.keyboard.press('Tab');
    const menu = page.getByRole('button', { name: 'Menu' });
    await expect(menu).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Tab');
    expect(await focused()).toBe('Projects');
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
  });
});

test.describe('design polish', () => {
  test('the morning and evening icons are two different drawings', async ({
    browser,
  }) => {
    const iconOf = async (look: string) => {
      const context = await browser.newContext({ reducedMotion: 'reduce' });
      const page = await context.newPage();
      await page.addInitScript((value) => {
        localStorage.setItem('theme', value);
      }, look);
      await page.goto('/about');
      const box = await page.evaluate((value) => {
        const icon = document.querySelector<SVGGElement>(
          `[data-time-icon="${value}"]`
        );
        const bounds = icon?.getBBox();
        return {
          top: bounds?.y ?? 0,
          bottom: (bounds?.y ?? 0) + (bounds?.height ?? 0),
        };
      }, look);
      await context.close();
      return box;
    };
    const [morning, evening] = await Promise.all([
      iconOf('morning'),
      iconOf('evening'),
    ]);
    // Morning has rays reaching up; evening starts lower, at the sun itself.
    expect(morning.top).toBeLessThan(6);
    expect(evening.top).toBeGreaterThan(7);
  });

  test('on a very wide screen the captions on the hills line up with the page', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 2200, height: 1000 });
    await page.goto('/about');
    const edges = await page.evaluate(() => {
      const box = (selector: string) =>
        document.querySelector(selector)?.getBoundingClientRect();
      // The header sits in the page's 1180px frame.
      const header = box('header');
      return {
        left: (box('[data-chip="left"]')?.left ?? 0) - (header?.left ?? 0),
        right: (box('[data-chip="right"]')?.right ?? 0) - (header?.right ?? 0),
      };
    });
    expect(Math.abs(edges.left)).toBeLessThan(1);
    expect(Math.abs(edges.right)).toBeLessThan(1);
  });

  test('nothing is written under the ruler until the voice is in use', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('.controls')).toHaveText('ListenReplay');
    await expect(page.getByText('Listen plays an AI voice')).toHaveCount(0);
    const below = await page.evaluate(() => {
      const ruler = document.querySelector('[data-convo-root] [data-ruler]');
      return (
        ruler?.parentElement?.nextElementSibling?.textContent?.trim() ?? ''
      );
    });
    expect(below).not.toContain('Listen');
  });

  for (const width of [390, 1440, 2200]) {
    test(`clouds over the hills drift at a gentle pace at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/about');
      const sky = page.getByTestId('footer-sky');
      await sky.scrollIntoViewIfNeeded();
      await expect(sky).toHaveAttribute('data-painted', MINUTE_OR_TIME);
      const speeds = await sky.evaluate((root) =>
        [...root.querySelectorAll<HTMLElement>('.sky-cloud')]
          .filter((cloud) => getComputedStyle(cloud).display !== 'none')
          .map((cloud) => {
            const seconds = Number.parseFloat(
              getComputedStyle(cloud).animationDuration
            );
            return (root.clientWidth + cloud.clientWidth) / seconds;
          })
      );
      expect(speeds.length).toBeGreaterThan(1);
      for (const speed of speeds) {
        // Pixels a second: seen to move, never hurried.
        expect(speed).toBeGreaterThan(4);
        expect(speed).toBeLessThan(7);
      }
    });
  }
});

test.describe('homepage note interactions', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip to notes' }).click();
  });

  test('hovering a note leaves transcript text undecorated', async ({
    page,
  }) => {
    await page.locator('#notes [data-entry]').first().hover();
    await expect(page.locator('[data-sent="0-1"]')).toHaveCSS(
      'text-decoration-line',
      'none'
    );
  });

  test('focusing a note link keeps its underline on the link alone', async ({
    page,
  }) => {
    const link = page.locator('#notes [data-entry] a').first();
    await link.focus();
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS('text-decoration-line', 'underline');
    await expect(page.locator('[data-sent="1-1"]')).toHaveCSS(
      'text-decoration-line',
      'none'
    );
  });

  test.describe('phone', () => {
    test.use({ hasTouch: true });
    test('tapping an inline note leaves transcript text undecorated', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole('button', { name: 'Transcript' }).tap();
      await page.locator('.inline-note [data-entry]').first().tap();
      await expect(page.locator('[data-sent="0-1"]')).toHaveCSS(
        'text-decoration-line',
        'none'
      );
    });
  });
});

test.describe('scrubbing the recording', () => {
  const position = (page: Page) =>
    page.locator('audio').evaluate((a: HTMLAudioElement) => a.currentTime);

  test('there is nothing to scrub until Listen is pressed', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip to notes' }).click();
    await expect(page.getByRole('slider')).toHaveCount(0);
    await expect(page.getByTestId('elapsed')).toHaveCount(0);
    await expect(page.locator('[data-mark]')).toHaveCount(0);
  });

  test('while listening the ruler is a slider and shows the time, with no extra marks', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await voiceStarted(page);
    await page.getByRole('button', { name: 'Pause' }).click();
    const slider = page.getByRole('slider', {
      name: 'Position in the recording',
    });
    await expect(slider).toBeVisible();
    await expect(page.locator('[data-mark]')).toHaveCount(0);
    // Only the ticks and the playhead are drawn.
    await expect(
      page.locator('[data-convo-root] [data-ruler] > *')
    ).toHaveCount(2);
    await expect(page.getByTestId('elapsed')).toHaveText(JUST_STARTED);
  });

  test('while listening, a sentence arrives word by word', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await voiceStarted(page);
    await page.getByRole('button', { name: 'Pause' }).click();
    // 50 s is part way through "Montu Mia's System Design is how I teach…".
    await page.getByRole('slider').fill('50');
    const words = (sentence: string) =>
      page
        .locator(`[data-sent="${sentence}"] [data-word]`)
        .evaluateAll((all) =>
          all.map((word) => word.getAttribute('data-state')).join('')
        );
    // Said, then still to come. Paused, no word is left blurred.
    expect(await words('2-1')).toMatch(WORD_BY_WORD);
    expect(await words('2-0')).toMatch(ALL_SAID);
    expect(await words('3-0')).toMatch(NONE_SAID);
    await expect(page.locator('[data-sent="2-1"]')).toHaveCSS('filter', 'none');
    await expect(
      page.locator('[data-sent="2-1"] [data-word][data-state="s"]')
    ).toHaveCount(0);
    // A word still to come is transparent, not hidden: a link around it
    // keeps its name for a screen reader and for the keyboard.
    const waiting = page
      .locator('[data-sent="2-1"] [data-word][data-state="w"]')
      .first();
    await expect(waiting).toHaveCSS('visibility', 'visible');
    await expect(waiting).toHaveCSS('opacity', '0');
    // A sentence still to come stays hidden as a whole.
    await expect(page.locator('[data-sent="3-0"]')).toBeHidden();
    // Read whole, the text is unchanged.
    await expect(page.locator('[data-sent="2-0"]')).toHaveText('I also write.');
  });

  test('a link is not there until its first word is', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await voiceStarted(page);
    await page.getByRole('button', { name: 'Pause' }).click();
    // 1:45: "I'm also on GitHub" has been said; LinkedIn and X have not.
    await page.getByRole('slider').fill('105');
    const transcript = page.locator('[data-col="transcript"]');
    await expect(
      transcript.locator('[data-sent="5-2"] [data-word]').first()
    ).toHaveAttribute('data-state', 'f');
    await expect(
      transcript.getByRole('link', { name: 'GitHub' })
    ).toBeVisible();
    await expect(
      transcript.getByRole('link', { name: 'LinkedIn' })
    ).toHaveCount(0);
    await expect(transcript.locator('[data-sent="5-2"] a').nth(1)).toBeHidden();
    // The address in the sentence before was said in full.
    await expect(
      transcript.getByRole('link', { name: 'hi@shakirul.com' })
    ).toBeVisible();
  });

  test('the end of the recording is the end everywhere', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await voiceStarted(page);
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.getByRole('slider').press('End');
    await expect(page.getByTestId('elapsed')).toHaveText('1:49 / 1:49');
    await expect(page.getByTestId('status')).toHaveText('Noted');
    expect(await voicePaused(page)).toBe(true);
    // From the end the button starts again from the beginning.
    await page.getByRole('button', { name: 'Listen again' }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await page.waitForTimeout(QUICK_MS);
    expect(await position(page)).toBeLessThan(5);
    await expect(page.getByTestId('elapsed')).toHaveText(JUST_STARTED);
  });

  test('moving along the ruler moves the voice, the lines and the notes, and never starts the voice', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await voiceStarted(page);
    await page.getByRole('button', { name: 'Pause' }).click();
    const slider = page.getByRole('slider');
    await slider.fill('45');
    await expect(page.getByTestId('elapsed')).toHaveText('0:45 / 1:49');
    expect(await position(page)).toBeCloseTo(45, 0);
    expect(await voicePaused(page)).toBe(true);
    await expect(page.getByTestId('status')).toHaveText('Paused');
    await expect(slider).toHaveAttribute(
      'aria-valuetext',
      '0:45 of 1:49. And outside of work?'
    );
    // The third question (00:44) has been asked; the fourth (00:56) has not.
    const asked = await page.evaluate(() =>
      [...document.querySelectorAll('[data-col="transcript"] p[data-seg]')].map(
        (q) => q.getAttribute('data-state')
      )
    );
    expect(asked).toEqual(['f', 'f', 'f', 'w', 'w', 'w']);
    // Still silent a moment later, and Resume carries on from there.
    await page.waitForTimeout(QUICK_MS);
    expect(await voicePaused(page)).toBe(true);
    expect(await position(page)).toBeCloseTo(45, 0);
    await page.getByRole('button', { name: 'Resume' }).click();
    await expect.poll(() => position(page)).toBeGreaterThan(45.2);
  });

  test('the ruler is worked with the arrow keys', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await voiceStarted(page);
    await page.getByRole('button', { name: 'Pause' }).click();
    const slider = page.getByRole('slider');
    await slider.fill('20');
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('elapsed')).toHaveText('0:25 / 1:49');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('elapsed')).toHaveText('0:15 / 1:49');
    await page.keyboard.press('Home');
    await expect(page.getByTestId('elapsed')).toHaveText('0:00 / 1:49');
    expect(await voicePaused(page)).toBe(true);
  });

  test('Skip puts the ruler back as it was', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await voiceStarted(page);
    await expect(page.getByRole('slider')).toHaveCount(1);
    await page.getByRole('button', { name: 'Skip to notes' }).click();
    await expect(page.getByRole('slider')).toHaveCount(0);
    expect(await voicePaused(page)).toBe(true);
  });
});

test.describe('shooting star', () => {
  test.use({ timezoneId: ZONE });
  const star = (page: Page) => page.getByTestId('shooting-star');
  const flown = async (page: Page) =>
    Number((await star(page).getAttribute('data-flown')) ?? '0');

  const openFooter = async (page: Page, look: TimeOfDay) => {
    await page.clock.install({ time: clockAt('23:00') });
    await openWithChoice(page, look, '/about');
    await page.getByRole('img', { name: TEA_HILLS }).scrollIntoViewIfNeeded();
  };

  test('at night, with the hills in view, one crosses after a while', async ({
    page,
  }) => {
    await openFooter(page, 'night');
    // The wait starts once the hills have been seen.
    await expect(star(page)).toHaveAttribute('data-waiting', '');
    expect(await flown(page)).toBe(0);
    // The first comes within half a minute of the hills being seen.
    await page.clock.fastForward('00:31');
    await expect.poll(() => flown(page)).toBe(1);
    // Rare: the next is at least three quarters of a minute away.
    await page.clock.fastForward('00:40');
    expect(await flown(page)).toBe(1);
  });

  test('never by day', async ({ page }) => {
    await openFooter(page, 'day');
    await page.clock.fastForward('05:00');
    expect(await flown(page)).toBe(0);
  });

  test('never with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openFooter(page, 'night');
    await page.clock.fastForward('05:00');
    expect(await flown(page)).toBe(0);
    await expect(star(page)).toBeHidden();
  });

  test('not while the tab is hidden, nor far from the footer', async ({
    page,
  }) => {
    await openFooter(page, 'night');
    await expect(star(page)).toHaveAttribute('data-waiting', '');
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', {
        configurable: true,
        get: () => true,
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.clock.fastForward('05:00');
    expect(await flown(page)).toBe(0);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', {
        configurable: true,
        get: () => false,
      });
      document.dispatchEvent(new Event('visibilitychange'));
      window.scrollTo(0, 0);
    });
    // Back at the top of a long page, the footer is out of sight.
    await expect.poll(() => star(page).getAttribute('data-waiting')).toBeNull();
    await page.clock.fastForward('05:00');
    expect(await flown(page)).toBe(0);
  });
});

test.describe('not found', () => {
  test('unknown address gets the 404 page', async ({ page }) => {
    const res = await page.goto('/nope');
    expect(res?.status()).toBe(404);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Is this page here?' })
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'the conversation' })
    ).toHaveAttribute('href', '/');
  });

  // These answer 200: the page shell is sent before the name is looked up,
  // and the page is marked noindex instead. A real 404 would need a proxy in
  // front of every project and work page.
  for (const path of ['/projects/nope', '/work/nope']) {
    test(`${path} gets the 404 page and is kept out of search`, async ({
      page,
    }) => {
      await page.goto(path);
      await expect(
        page.getByRole('heading', { level: 1, name: 'Is this page here?' })
      ).toBeVisible();
      const robots = await page
        .locator('meta[name="robots"]')
        .evaluateAll((tags) => tags.map((tag) => tag.getAttribute('content')));
      expect(robots.length).toBeGreaterThan(0);
      for (const rule of robots) {
        expect(rule).toContain('noindex');
      }
    });
  }
});

test.describe('sitemap', () => {
  test('every address in the sitemap is a page on this site', async ({
    request,
  }) => {
    const xml = await (await request.get('/sitemap.xml')).text();
    const paths = [...xml.matchAll(SITEMAP_LOC)].map(
      (found) => new URL(found[1]).pathname
    );
    expect(paths.length).toBeGreaterThan(20);
    const answers = await Promise.all(
      paths.map(async (path) => ({
        path,
        status: (await request.get(path)).status(),
      }))
    );
    expect(answers.filter((answer) => answer.status !== 200)).toEqual([]);
  });
});

test.describe('share cards', () => {
  // What a link shows when it is pasted into X, Facebook, LinkedIn or a chat.
  const PAGES = [
    { path: '/', title: 'Shakirul Hasan Khan', type: 'website' },
    { path: '/about', title: 'About', type: 'profile' },
    { path: '/work', title: 'Work', type: 'website' },
    { path: '/projects', title: 'Projects', type: 'website' },
    { path: '/posts', title: 'Writing', type: 'website' },
    { path: '/photos', title: 'Photography', type: 'website' },
    {
      path: '/work/ramble',
      title: 'Software Engineer at Ramble',
      type: 'article',
    },
    { path: '/projects/trak', title: 'trak.sh', type: 'article' },
    {
      path: '/posts/why-not-px',
      title: 'Why Should You Not Use px?',
      type: 'article',
    },
    {
      path: '/posts/confusion-about-load-balancers',
      title: 'I confused myself thinking about Load Balancers',
      type: 'article',
    },
  ];
  const SITE = 'https://shakirul.com';

  for (const { path, title, type } of PAGES) {
    test(`${path} has its own title, address and picture`, async ({
      page,
      request,
    }) => {
      await page.goto(path);
      const meta = (name: string) =>
        page
          .locator(`meta[property="${name}"], meta[name="${name}"]`)
          .first()
          .getAttribute('content');
      const address = path === '/' ? SITE : `${SITE}${path}`;
      expect(await meta('og:title')).toBe(title);
      expect(await meta('twitter:title')).toBe(title);
      expect(await meta('og:url')).toBe(address);
      expect(await meta('og:type')).toBe(type);
      expect(await meta('og:site_name')).toBe('Shakirul Hasan Khan');
      expect(await meta('twitter:card')).toBe('summary_large_image');
      expect(await meta('og:description')).toBe(await meta('description'));
      expect(await meta('twitter:description')).toBe(await meta('description'));
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        address
      );
      // A full address on this site, the same picture for both, and it loads.
      const picture = (await meta('og:image')) ?? '';
      expect(picture.startsWith(`${SITE}/share/`)).toBe(true);
      expect(await meta('twitter:image')).toBe(picture);
      expect(await meta('og:image:width')).toBe('1200');
      expect(await meta('og:image:height')).toBe('630');
      expect((await meta('og:image:alt')) ?? '').toContain(title);
      const image = await request.get(new URL(picture).pathname);
      expect(image.status()).toBe(200);
      expect(image.headers()['content-type']).toBe('image/png');
      // Big enough to be a drawn card, small enough for every platform.
      const bytes = (await image.body()).length;
      expect(bytes).toBeGreaterThan(MIN_CARD_BYTES);
      expect(bytes).toBeLessThan(MAX_CARD_BYTES);
    });
  }

  test('every page has a different picture', async ({ page }) => {
    const pictures: string[] = [];
    for (const { path } of PAGES) {
      await page.goto(path);
      pictures.push(
        (await page
          .locator('meta[property="og:image"]')
          .first()
          .getAttribute('content')) ?? ''
      );
    }
    expect(new Set(pictures).size).toBe(PAGES.length);
  });

  test('a picture that was never made is not found', async ({ request }) => {
    expect((await request.get('/share/nope')).status()).toBe(404);
  });

  test('the old picture address still works', async ({ request }) => {
    const image = await request.get('/opengraph-image');
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toBe('image/png');
  });

  test('the web app manifest the page names is there', async ({
    page,
    request,
  }) => {
    await page.goto('/');
    const href =
      (await page.locator('link[rel="manifest"]').getAttribute('href')) ?? '';
    expect((await request.get(href)).status()).toBe(200);
  });
});

test.describe('not found, odd names', () => {
  for (const slug of ['toString', 'constructor', '__proto__']) {
    test(`a project called ${slug} is simply not found`, async ({ page }) => {
      await page.goto(`/projects/${slug}`);
      await expect(
        page.getByRole('heading', { level: 1, name: 'Is this page here?' })
      ).toBeVisible();
    });
  }
});

test.describe('home', () => {
  test('home is complete without scripts', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.getByText('The dates are in the resume.')).toBeVisible();
    await expect(
      page.locator('#notes').getByText('hi@shakirul.com. Sylhet, Bangladesh.')
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'All twelve, in detail' })
    ).toBeVisible();
    // A form that needs scripts would do nothing here; the email line stands in.
    await expect(page.getByLabel(ASK_LABEL)).toBeHidden();
    await expect(page.getByText('Your turn. Write to')).toBeVisible();
    await context.close();
  });

  test('reduced motion gets the finished page', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.getByTestId('status')).toBeEmpty();
    await expect(page.getByRole('button', { name: 'Replay' })).toBeVisible();
    await context.close();
  });

  test('phone shows two tabs', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await page.goto('/');
    await page.getByRole('button', { name: 'Notes · 14' }).click();
    await expect(
      page.getByRole('heading', { name: 'Notes', exact: true })
    ).toBeVisible();
    await expect(page.getByText('Who are you?')).toBeHidden();
    await context.close();
  });
});

test.describe('home playback', () => {
  test('a completed transcript starts over on refresh, even with old visit flags', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem('transcript-complete', '1');
      localStorage.setItem('sylhet-intro-seen', '1');
    });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute(
      'data-journey',
      'playing'
    );
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Skip to notes' }).click();
    await expect(page.getByRole('button', { name: 'Replay' })).toBeVisible();
    await page.mouse.wheel(0, 1300);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute(
      'data-journey',
      'playing'
    );
    await expect(page.locator('[data-playhead]')).toHaveCSS('left', '0px');
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await expect(page.locator('[data-sent]').first()).toBeHidden();
    await expect(page.locator('[data-sent]').first()).toBeVisible({
      timeout: 7000,
    });
    await expect(page.locator('[data-sent]').last()).toBeHidden();
    await expect(page.locator('#notes [data-entry]').last()).toBeHidden();
  });

  test('the first note arrives after the answer, without showing later notes', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.locator('html[data-journey]')).toHaveCount(0, {
      timeout: 7000,
    });
    await expect(page.locator('[data-convo-live]')).toBeAttached();
    const first = page.locator('#notes [data-entry]').first();
    await expect(first).toBeHidden();
    await expect(first).toBeVisible();
    await expect(page.locator('[data-sent="0-3"]')).toHaveAttribute(
      'data-state',
      'f'
    );
    await expect(page.locator('#notes [data-entry]').last()).toBeHidden();
  });

  test('the playhead starts at the start and only ever moves forward', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 3000 });
    await page.goto('/');
    await expect(page.locator('html[data-journey]')).toHaveCount(0, {
      timeout: 7000,
    });
    const samples = await page.evaluate(async () => {
      const head = document.querySelector('[data-playhead]');
      const seen: { x: number; at: number }[] = [];
      for (let i = 0; i < 25; i += 1) {
        seen.push({
          x: head?.getBoundingClientRect().left ?? 0,
          at: performance.now(),
        });
        await new Promise((done) => setTimeout(done, 100));
      }
      return seen;
    });
    // Pixels per millisecond between samples: a slow machine stretches the
    // gap between two samples, and the distance with it, but not the speed.
    const speeds = samples.slice(1).map((now, i) => {
      const before = samples.at(i) ?? now;
      return (now.x - before.x) / Math.max(1, now.at - before.at);
    });
    const overall =
      ((samples.at(-1)?.x ?? 0) - (samples.at(0)?.x ?? 0)) /
      ((samples.at(-1)?.at ?? 1) - (samples.at(0)?.at ?? 0));
    expect(overall).toBeGreaterThan(0);
    // Never backwards, and never a burst several times the steady speed.
    expect(Math.min(...speeds)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...speeds)).toBeLessThan(overall * BURST);
  });

  test('with storage blocked the home page still plays', async ({ page }) => {
    await page.addInitScript(() => {
      const blocked = () => {
        throw new DOMException('Storage is blocked', 'SecurityError');
      };
      Storage.prototype.getItem = blocked;
      Storage.prototype.setItem = blocked;
    });
    await page.goto('/');
    await expect(
      page.getByRole('button', { name: 'Skip to notes' })
    ).toBeVisible();
  });

  test('waiting lines stay hidden while spoken lines fade into focus', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('html[data-journey]')).toHaveCount(0, {
      timeout: 7000,
    });
    await expect(page.locator('[data-convo-live]')).toBeAttached();
    const sentence = page.locator('[data-sent]').last();
    await expect(sentence).toBeHidden();
    await expect(sentence).toHaveCSS('transition-property', 'opacity');
    await expect(page.locator('[data-seg][data-state="s"]').first()).toHaveCSS(
      'filter',
      'blur(3.5px)'
    );
    await page.getByRole('button', { name: 'Skip to notes' }).click();
    await expect(sentence).toBeVisible();
  });

  test('the opening finishes by itself', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 4000 });
    await page.goto('/');
    await expect(
      page.getByRole('button', { name: 'Skip to notes' })
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Replay' })).toBeVisible({
      timeout: 25_000,
    });
  });

  test('the opening waits until its first question is on screen', async ({
    page,
  }) => {
    // A short window: the first question starts below the fold.
    await page.setViewportSize(SHORT_WINDOW);
    await page.goto('/');
    await expect(page.getByTestId('status')).toBeEmpty();
    await page.waitForTimeout(PAST_FALLBACK_MS);
    await expect(page.locator('[data-seg][data-state="f"]')).toHaveCount(0);
    await page.mouse.wheel(0, ONE_SCREEN);
    await expect(
      page.locator('[data-seg][data-state="f"]').first()
    ).toBeVisible();
  });

  test('with reduced motion, Listen and Replay never hide the page', async ({
    browser,
  }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/');
    const hidden = page.locator(
      '[data-seg][data-state="w"], [data-note][data-state="w"]'
    );
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await expect(page.getByTestId('status')).toHaveText('Speaking');
    await expect(hidden).toHaveCount(0);
    await page.getByRole('button', { name: 'Skip to notes' }).click();
    await page.getByRole('button', { name: 'Replay' }).click();
    await expect(page.getByTestId('status')).toBeEmpty();
    await expect(hidden).toHaveCount(0);
    await context.close();
  });

  test('content unhides if hydration never arrives', async ({ page }) => {
    // Scripts fail to load; the stylesheet (same folder) still arrives.
    await page.route(SCRIPT_CHUNK, (route) => route.abort());
    await page.goto('/');
    const line = page
      .locator('[data-seg]')
      .filter({ hasText: 'The dates are in the resume.' });
    await expect(line).toHaveCSS('opacity', '0');
    await expect(line).toHaveCSS('opacity', '1', { timeout: 6000 });
    await expect(line).toBeVisible();
  });

  test('arriving from another page plays the transcript without the hills', async ({
    page,
  }) => {
    await page.goto('/about');
    await page.getByRole('link', { name: 'Shakirul Hasan Khan' }).click();
    await expect(
      page.getByRole('button', { name: 'Skip to notes' })
    ).toBeVisible();
    await expect(page.locator('html[data-journey]')).toHaveCount(0);
    await expect(page.locator('.journey')).toBeHidden();
  });

  test('the phone notes tab continues silent playback while the transcript is hidden', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.locator('html[data-journey]')).toHaveCount(0, {
      timeout: 7000,
    });
    const inline = page.locator('.inline-note').first();
    await expect(page.locator('[data-convo-live]')).toBeAttached();
    await expect(inline).toBeHidden();
    await expect(inline).toBeVisible();
    await expect(page.locator('.inline-note').last()).toBeHidden();
    await page.getByRole('button', { name: NOTES_TAB }).click();
    const notes = page.locator('#notes [data-entry]');
    await expect(notes.first()).toBeVisible();
    await expect(notes.last()).toBeHidden();
    await expect(notes.nth(2)).toBeVisible({ timeout: 6500 });
    await expect(notes.last()).toBeHidden();
  });
});

test.describe('phone tabs follow the buttons', () => {
  test('Skip to notes opens the notes; Replay goes back to the transcript', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByTestId('status')).toBeEmpty();
    await page.getByRole('button', { name: 'Skip to notes' }).click();
    await expect(
      page.getByRole('heading', { name: 'Notes', exact: true })
    ).toBeVisible();
    await expect(page.getByText('Who are you?')).toBeHidden();
    await page.getByRole('button', { name: 'Replay' }).click();
    await expect(
      page.getByRole('button', { name: 'Transcript', pressed: true })
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Notes', exact: true })
    ).toBeHidden();
  });
});

test.describe('listen mode', () => {
  test('audio is silent until Listen', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip to notes' }).click();
    const idle = await page
      .locator('audio')
      .evaluate((a: HTMLAudioElement) => a.paused && a.currentTime === 0);
    expect(idle).toBe(true);
  });

  test('listen, pause, resume', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await expect(page.getByTestId('status')).toHaveText('Speaking');
    await voiceStarted(page);
    await page.getByRole('button', { name: 'Pause' }).click();
    await expect(page.getByTestId('status')).toHaveText('Paused');
    expect(await voicePaused(page)).toBe(true);
    await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
    await page.getByRole('button', { name: 'Resume' }).click();
    await expect(page.getByTestId('status')).toHaveText('Speaking');
    await expect.poll(() => voicePaused(page)).toBe(false);
  });

  test('a broken audio file falls back to a timer', async ({ page }) => {
    await page.route('**/audio/**', (route) => route.abort());
    await page.goto('/');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await expect(page.getByTestId('status')).toHaveText('Speaking');
    await expect(page.locator('[data-seg][data-state="f"]').nth(2)).toBeVisible(
      { timeout: 8000 }
    );
  });

  test('paused after the last note but before the end, the button says Resume', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await voiceStarted(page);
    // The notes are complete at 82 seconds; the recording runs a little longer.
    await page.locator('audio').evaluate((a: HTMLAudioElement) => {
      Object.defineProperty(a, 'currentTime', { get: () => 83 });
    });
    await page.getByRole('button', { name: 'Pause' }).click();
    await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Listen again' })
    ).toHaveCount(0);
  });

  test('skip to notes stops the voice', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await expect(page.getByTestId('status')).toHaveText('Speaking');
    await page.getByRole('button', { name: 'Skip to notes' }).click();
    await expect(page.getByTestId('status')).toBeEmpty();
    const paused = await page
      .locator('audio')
      .evaluate((a: HTMLAudioElement) => a.paused);
    expect(paused).toBe(true);
    await expect(
      page.getByRole('button', { name: 'Listen', exact: true })
    ).toBeVisible();
  });

  test('a voice that stalls midway hands over to the timer', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    const audio = page.locator('audio');
    await expect
      .poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime))
      .toBeGreaterThan(0);
    // The stream stops delivering: the position no longer moves.
    await audio.evaluate((a: HTMLAudioElement) => {
      const frozen = a.currentTime;
      Object.defineProperty(a, 'currentTime', { get: () => frozen });
    });
    await expect(page.locator('[data-seg][data-state="f"]').nth(3)).toBeVisible(
      { timeout: STALL_TIMEOUT_MS }
    );
    await expect(page.getByTestId('status')).toHaveText(
      'Playing without sound'
    );
    // The timer has taken over, so the voice must not start up again out of step.
    expect(await audio.evaluate((a: HTMLAudioElement) => a.paused)).toBe(true);
  });

  test('a voice that never arrives is cancelled once the timer takes over', async ({
    page,
  }) => {
    // The request hangs: neither an error nor any sound.
    await page.route('**/audio/**', hang);
    await page.goto('/');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await expect(page.locator('[data-seg][data-state="f"]').nth(2)).toBeVisible(
      { timeout: SLOW_START_TIMEOUT_MS }
    );
    const paused = await page
      .locator('audio')
      .evaluate((a: HTMLAudioElement) => a.paused);
    expect(paused).toBe(true);
  });

  test('pausing the voice from outside the page shows Resume', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await expect(page.getByTestId('status')).toHaveText('Speaking');
    // A media key, a phone call, another tab taking the audio.
    await page.locator('audio').evaluate((a: HTMLAudioElement) => a.pause());
    await expect(page.getByTestId('status')).toHaveText('Paused');
    await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
  });

  test('leaving mid-Listen and coming back shows the recording paused', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await expect(page.getByTestId('status')).toHaveText('Speaking');
    await voiceStarted(page);
    await page.getByRole('banner').getByRole('link', { name: 'About' }).click();
    await expect(
      page.getByRole('heading', { name: 'Tell me about yourself.' })
    ).toBeVisible();
    // The voice must not carry on over another page.
    await expect.poll(() => voicePaused(page)).toBe(true);
    // Back returns to the recording where it stopped, ready to resume.
    await page.goBack();
    await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
    await expect(page.getByTestId('status')).toHaveText('Paused');
    await expect(page.locator('html[data-journey]')).toHaveCount(0);
    expect(await voicePaused(page)).toBe(true);
  });
});

test.describe('ruler', () => {
  test('only the home page ruler has a playhead', async ({ page }) => {
    await page.goto('/work');
    await expect(page.locator('[data-ruler]')).toHaveCount(1);
    await expect(page.locator('[data-playhead]')).toHaveCount(0);
    await page.goto('/');
    await expect(page.locator('[data-playhead]')).toHaveCount(1);
  });
});

test.describe('footer', () => {
  test.use({ timezoneId: ZONE });

  for (const path of FOOTER_PATHS) {
    test(`footer closes ${path}`, async ({ page }) => {
      await page.goto(path);
      const footer = page.getByRole('contentinfo');
      // Only the home page has something to listen to.
      const [label, thanks] = FOOTER_WORDS[path === '/' ? 'home' : 'page'];
      await expect(footer.getByText(thanks)).toBeVisible();
      await expect(footer.getByText(label)).toBeVisible();
      await expect(
        footer.getByRole('link', { name: 'Google Scholar' })
      ).toBeVisible();
      // Not in the menu at the top, so every page has to lead there from here.
      await expect(
        footer.getByRole('link', { name: 'Photography' })
      ).toHaveAttribute('href', '/photos');
      await expect(footer.getByRole('img', { name: TEA_HILLS })).toBeVisible();
    });
  }

  test('the picture is not worked out until the footer is near', async ({
    page,
  }) => {
    await page.goto('/about');
    const hills = page.getByRole('img', { name: TEA_HILLS });
    const pixels = () => hills.evaluate((c: HTMLCanvasElement) => c.width);
    // An untouched canvas keeps the browser's default width.
    expect(await pixels()).toBe(UNTOUCHED_CANVAS);
    await hills.scrollIntoViewIfNeeded();
    await expect(hills).toHaveAttribute('data-hills', 'grown', GROWN);
    expect(await pixels()).toBeGreaterThan(UNTOUCHED_CANVAS);
  });

  test('asking for reduced motion while the page is open stops the replay', async ({
    page,
  }) => {
    await page.goto('/about');
    const hills = page.getByRole('img', { name: TEA_HILLS });
    await hills.scrollIntoViewIfNeeded();
    await expect(hills).toHaveAttribute('data-hills', 'grown', GROWN);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // The caption is now plain text and tapping it cannot restart growth.
    await expect(
      page.getByRole('button', { name: 'Grow the hills again' })
    ).toHaveCount(0);
    await page.getByText('Tea hills, Sylhet').click();
    await expect(hills).toHaveAttribute('data-hills', 'grown');
    await expect(page.getByTestId('footer-sky')).toHaveAttribute(
      'data-clouds',
      'out'
    );
  });

  test('asking for reduced motion mid-growth finishes the picture at once', async ({
    page,
  }) => {
    await page.goto('/about');
    const hills = page.getByRole('img', { name: TEA_HILLS });
    await hills.scrollIntoViewIfNeeded();
    await expect(hills).toHaveAttribute('data-hills', 'grown', GROWN);
    // Replay, then ask for stillness in the same breath.
    await page.getByRole('button', { name: 'Grow the hills again' }).click();
    await expect(hills).toHaveAttribute('data-hills', 'growing');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(hills).toHaveAttribute('data-hills', 'grown', {
      timeout: QUICK_MS,
    });
    await expect(page.getByTestId('footer-sky')).toHaveAttribute(
      'data-clouds',
      'out',
      { timeout: QUICK_MS }
    );
  });

  test('a new look chosen far from the footer is painted on the way back', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.setFixedTime(clockAt('12:00'));
    await page.goto('/about');
    const hills = page.getByRole('img', { name: TEA_HILLS });
    await hills.scrollIntoViewIfNeeded();
    await expect(hills).toHaveAttribute('data-hills', 'grown');
    const ink = () =>
      hills.evaluate((canvas: HTMLCanvasElement) => {
        const data =
          canvas
            .getContext('2d')
            ?.getImageData(0, 0, canvas.width, canvas.height).data ??
          new Uint8ClampedArray();
        let sum = 0;
        for (let i = 0; i < data.length; i += 4) {
          sum += (data.at(i) ?? 0) + (data.at(i + 1) ?? 0);
        }
        return sum;
      });
    const day = await ink();
    await page.evaluate(() => window.scrollTo(0, 0));
    await switchTo(page, 'night');
    // Nobody can see the picture from up here, so it is left as it was.
    await page.waitForTimeout(QUICK_MS);
    expect(await ink()).toBe(day);
    await hills.scrollIntoViewIfNeeded();
    await expect.poll(ink).not.toBe(day);
  });

  test('the hills can be grown again from the keyboard', async ({ page }) => {
    await page.goto('/about');
    const hills = page.getByRole('img', { name: TEA_HILLS });
    await hills.scrollIntoViewIfNeeded();
    await expect(hills).toHaveAttribute('data-hills', 'grown', GROWN);
    const again = page.getByRole('button', { name: 'Grow the hills again' });
    await again.focus();
    await expect(again).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(hills).toHaveAttribute('data-hills', 'growing');
  });

  test('the hills are painted, and repainted for the dark theme', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.setFixedTime(clockAt('12:00'));
    await page.goto('/about');
    const hills = page.getByRole('img', { name: TEA_HILLS });
    await hills.scrollIntoViewIfNeeded();
    const corner = () =>
      hills.evaluate((canvas: HTMLCanvasElement) => {
        const ctx = canvas.getContext('2d');
        const data = ctx?.getImageData(0, 0, canvas.width, canvas.height).data;
        let painted = 0;
        let sum = 0;
        for (const [i, value] of (data ?? []).entries()) {
          if (i % 4 === 3 && value > 0) {
            painted += 1;
            sum += (data?.[i - 1] ?? 0) + (data?.[i - 2] ?? 0);
          }
        }
        return { painted, sum };
      });
    await expect(hills).toHaveAttribute('data-hills', 'grown');
    const light = await corner();
    expect(light.painted).toBeGreaterThan(10_000);
    await switchTo(page, 'night');
    // The picker is at the top of the page; the hills are repainted on the way back.
    await hills.scrollIntoViewIfNeeded();
    await expect.poll(async () => (await corner()).sum).not.toBe(light.sum);
  });
});

const LONG_ADDRESS = /portfolioportfolio/;
const PHONE_WIDTH = 390;

test.describe('ask box', () => {
  test.beforeEach(async ({ page }) => {
    // Reduced motion: the conversation starts finished.
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  const reply = (page: Page, status: number, body?: object) =>
    page.route('**/api/ask', (r) => r.fulfill({ status, json: body ?? {} }));

  test('an answer joins the transcript and the notes', async ({ page }) => {
    await reply(page, HTTP_OK, {
      answer: 'Python on the server, Swift on Mac and iPhone.',
      notes: ['Python, TypeScript, React, Swift'],
      inScope: true,
    });
    await page.goto('/');
    await page.getByRole('button', { name: "What's your stack?" }).click();
    await expect(
      page.getByText('Python on the server, Swift on Mac and iPhone.')
    ).toBeVisible();
    await expect(page.getByText('You asked', { exact: true })).toBeVisible();
    await expect(
      page.getByText('Python, TypeScript, React, Swift')
    ).toBeVisible();
    await expect(page.getByLabel(ASK_LABEL)).toHaveValue('');
  });

  test('a suggestion goes away once it is answered, and focus stays in the box', async ({
    page,
  }) => {
    await reply(page, HTTP_OK, {
      answer: 'Kept short.',
      notes: [],
      inScope: true,
    });
    await page.goto('/');
    const stack = page.getByRole('button', { name: "What's your stack?" });
    await stack.click();
    await expect(page.getByText('Kept short.')).toBeVisible();
    await expect(stack).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'What was hard about Peaches?' })
    ).toBeFocused();

    // Typed by hand, in other clothes, it is the same question.
    await page.getByLabel(ASK_LABEL).fill('what do you teach');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'What do you teach?' })
    ).toHaveCount(0);
  });

  test('a sent question leaves the box, which waits for the answer', async ({
    page,
  }) => {
    let release = () => {
      // Replaced below, once the request is held.
    };
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/api/ask', async (r) => {
      await held;
      await r.fulfill({
        status: HTTP_OK,
        json: { answer: 'Kept short.', notes: [], inScope: true },
      });
    });
    await page.goto('/');
    const field = page.getByLabel(ASK_LABEL);
    await field.fill('Do you teach?');
    await field.press('Enter');
    await expect(page.getByText('Thinking', { exact: true })).toBeVisible();
    await expect(field).toHaveValue('');
    await expect(field).toBeDisabled();
    release();
    await expect(page.getByText('Kept short.')).toBeVisible();
    // Ready for the next one, without reaching for the mouse.
    await expect(field).toBeEnabled();
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('');
  });

  test('an answer does not pull focus back from somewhere else on the page', async ({
    page,
  }) => {
    let release = () => {
      // Replaced below, once the request is held.
    };
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/api/ask', async (r) => {
      await held;
      await r.fulfill({
        status: HTTP_OK,
        json: { answer: 'Kept short.', notes: [], inScope: true },
      });
    });
    await page.goto('/');
    await page.getByRole('button', { name: "What's your stack?" }).click();
    const replay = page.getByRole('button', { name: 'Replay' });
    await replay.focus();
    release();
    await expect(page.getByText('Kept short.')).toBeVisible();
    await expect(replay).toBeFocused();
  });

  test('focus moves to the suggestion that took the place of the one asked', async ({
    page,
  }) => {
    await reply(page, HTTP_OK, {
      answer: 'Kept short.',
      notes: [],
      inScope: true,
    });
    await page.goto('/');
    await page
      .getByRole('button', { name: 'What was hard about Peaches?' })
      .click();
    await expect(page.getByText('Kept short.')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'What do you teach?' })
    ).toBeFocused();
  });

  test('over the limit says so, and keeps the question', async ({ page }) => {
    await reply(page, HTTP_TOO_MANY, { error: 'too_many' });
    await page.goto('/');
    await page.getByLabel(ASK_LABEL).fill('One more?');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'limit on questions' })
    ).toBeVisible();
    await expect(page.getByLabel(ASK_LABEL)).toHaveValue('One more?');
  });

  test('what a visitor asks, and what comes back, is kept out of session recordings', async ({
    page,
  }) => {
    await reply(page, HTTP_OK, {
      answer: 'Kept to ourselves.',
      notes: ['A note of the answer'],
      inScope: true,
    });
    await page.goto('/');
    const field = page.getByLabel(ASK_LABEL);
    await field.fill('Is this private?');
    await field.press('Enter');
    await expect(page.getByText('Kept to ourselves.')).toBeVisible();
    // The class PostHog leaves out of recordings and click capture.
    const hidden = '.ph-no-capture';
    const within = (text: string) =>
      page.locator(hidden).filter({ hasText: text }).first();
    await expect(within('Is this private?')).toBeVisible();
    await expect(within('Kept to ourselves.')).toBeVisible();
    await expect(within('A note of the answer')).toBeVisible();
    await expect(field).toHaveClass(NOT_RECORDED);
  });

  test('the question says whether it was clicked or typed', async ({
    page,
  }) => {
    const bodies: unknown[] = [];
    await page.route('**/api/ask', (r) => {
      bodies.push(r.request().postDataJSON());
      return r.fulfill({
        status: HTTP_OK,
        json: { answer: 'Noted.', notes: [], inScope: true },
      });
    });
    await page.goto('/');
    await page.getByRole('button', { name: "What's your stack?" }).click();
    await expect(page.getByText('Noted.')).toHaveCount(1);
    const field = page.getByLabel(ASK_LABEL);
    await field.fill('And by hand?');
    await field.press('Enter');
    await expect(page.getByText('Noted.')).toHaveCount(2);
    expect(bodies).toEqual([
      { question: "What's your stack?", source: 'chip' },
      { question: 'And by hand?', source: 'typed' },
    ]);
  });

  test('a web address in an answer is a link', async ({ page }) => {
    await reply(page, HTTP_OK, {
      answer: 'My GitHub is https://github.com/KhanShaheb34.',
      notes: [],
      inScope: true,
    });
    await page.goto('/');
    await page.getByRole('button', { name: "What's your stack?" }).click();
    const link = page.getByRole('link', { name: 'github.com/KhanShaheb34' });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute(
      'href',
      'https://github.com/KhanShaheb34'
    );
    await expect(link).toHaveAttribute('target', '_blank');
  });

  test('a web address in a note of an answer is a link', async ({ page }) => {
    await reply(page, HTTP_OK, {
      answer: 'It is on GitHub.',
      notes: ['Portfolio source: https://github.com/KhanShaheb34/portfolio'],
      inScope: true,
    });
    await page.goto('/');
    await page.getByRole('button', { name: "What's your stack?" }).click();
    const link = page.getByRole('link', {
      name: 'github.com/KhanShaheb34/portfolio',
    });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute(
      'href',
      'https://github.com/KhanShaheb34/portfolio'
    );
  });

  test('a long address in an answer or a note stays inside a phone screen', async ({
    page,
  }) => {
    // One unbroken run: no slash or hyphen for a line to break at.
    const address = `https://github.com/${'portfolio'.repeat(8)}`;
    await reply(page, HTTP_OK, {
      answer: `It is at ${address}`,
      notes: [`Source: ${address}`],
      inScope: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByRole('button', { name: "What's your stack?" }).click();
    const rightEdge = async () => {
      const box = await page
        .getByRole('link', { name: LONG_ADDRESS })
        .locator('visible=true')
        .first()
        .boundingBox();
      return (box?.x ?? 0) + (box?.width ?? Number.POSITIVE_INFINITY);
    };
    expect(await rightEdge()).toBeLessThanOrEqual(PHONE_WIDTH);
    await page.getByRole('button', { name: NOTES_TAB }).click();
    expect(await rightEdge()).toBeLessThanOrEqual(PHONE_WIDTH);
  });

  test('a suggestion that failed is still offered', async ({ page }) => {
    await reply(page, HTTP_SERVER_ERROR);
    await page.goto('/');
    const stack = page.getByRole('button', { name: "What's your stack?" });
    await stack.click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'Not sent.' })
    ).toBeVisible();
    await expect(stack).toBeVisible();
  });

  test('a failure keeps the question', async ({ page }) => {
    await reply(page, HTTP_SERVER_ERROR);
    await page.goto('/');
    await page.getByLabel(ASK_LABEL).fill('What was hard about Peaches?');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'Not sent.' })
    ).toBeVisible();
    await expect(page.getByLabel(ASK_LABEL)).toHaveValue(
      'What was hard about Peaches?'
    );
  });

  test('a reply that is not an answer counts as a failure', async ({
    page,
  }) => {
    await reply(page, HTTP_OK, { hello: 'world' });
    await page.goto('/');
    await page.getByRole('button', { name: 'What do you teach?' }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'Not sent.' })
    ).toBeVisible();
    await expect(page.getByLabel(ASK_LABEL)).toHaveValue('What do you teach?');
  });

  test('out of scope shows the fixed line', async ({ page }) => {
    await reply(page, HTTP_OK, {
      answer: OUT_OF_SCOPE,
      notes: [],
      inScope: false,
    });
    await page.goto('/');
    await page.getByLabel(ASK_LABEL).fill('What is your favourite film?');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect(
      page.getByText("I don't have an answer to that one.")
    ).toBeVisible();
    await expect(page.getByText('You asked', { exact: true })).toHaveCount(0);
  });

  test('empty and double submits send nothing extra', async ({ page }) => {
    let sent = 0;
    await page.route('**/api/ask', async (r) => {
      sent += 1;
      await new Promise((done) => setTimeout(done, SLOW_REPLY_MS));
      await r.fulfill({
        status: HTTP_OK,
        json: { answer: 'Yes.', notes: [], inScope: true },
      });
    });
    await page.goto('/');
    const ask = page.getByRole('button', { name: 'Ask', exact: true });
    await ask.click();
    expect(sent).toBe(0);
    await page.getByLabel(ASK_LABEL).fill('Do you teach?');
    await ask.click();
    await expect(page.getByText('Thinking', { exact: true })).toBeVisible();
    await expect(
      page.getByText('Do you teach?', { exact: true })
    ).toBeVisible();
    await ask.click({ force: true });
    await expect(page.getByText('Yes.')).toBeVisible();
    expect(sent).toBe(1);
  });

  test('an answer that arrives while the visitor is on another page is kept', async ({
    page,
  }) => {
    await page.route('**/api/ask', async (r) => {
      await new Promise((done) => setTimeout(done, AWAY_REPLY_MS));
      await r.fulfill({
        status: HTTP_OK,
        json: { answer: 'Python and system design.', notes: [], inScope: true },
      });
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'What do you teach?' }).click();
    await expect(page.getByText('Thinking', { exact: true })).toBeVisible();
    await page.getByRole('banner').getByRole('link', { name: 'About' }).click();
    await expect(
      page.getByRole('heading', { name: 'Tell me about yourself.' })
    ).toBeVisible();
    await page.goBack();
    // Exact: a line about teaching elsewhere on the page shares these words.
    await expect(
      page.getByText('Python and system design.', { exact: true })
    ).toBeVisible();
    await expect(page.getByText('Thinking', { exact: true })).toBeHidden();
    await expect(
      page.getByRole('button', { name: 'Ask', exact: true })
    ).toBeEnabled();
  });

  test('on a phone an asked note counts in the notes tab', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await reply(page, HTTP_OK, {
      answer: 'Python and system design.',
      notes: ['Teaches Python and system design'],
      inScope: true,
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'What do you teach?' }).click();
    await expect(page.getByText('Python and system design.')).toBeVisible();
    await page.getByRole('button', { name: 'Notes · 15' }).click();
    await expect(
      page.getByText('Teaches Python and system design')
    ).toBeVisible();
    await context.close();
  });

  test('the route refuses a bad body, and answers nothing without a store to count in', async ({
    request,
  }) => {
    const bad = await request.post('/api/ask', { data: { nope: 1 } });
    expect(bad.status()).toBe(HTTP_BAD_REQUEST);
    const notJson = await request.post('/api/ask', {
      data: 'hello',
      headers: { 'content-type': 'text/plain' },
    });
    expect(notJson.status()).toBe(HTTP_BAD_REQUEST);
    const good = await request.post('/api/ask', {
      data: { question: 'What do you teach?' },
    });
    expect(good.status()).toBe(HTTP_UNAVAILABLE);
  });
});

test.describe('sky', () => {
  test.use({ timezoneId: ZONE });

  const at = clockAt;
  const hillsOf = (page: Page) => page.getByRole('img', { name: TEA_HILLS });

  /**
   * What is in the sky part of the footer picture: how many peach pixels (the
   * sun), how many pale ones (moon and stars), and where the peach ones sit,
   * as shares of the canvas width and height.
   */
  const skyTally = (page: Page) =>
    // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: runs in the page, so it cannot be split into helpers out here
    hillsOf(page).evaluate((canvas: HTMLCanvasElement) => {
      const rows = Math.floor(canvas.height * 0.42);
      const data =
        canvas.getContext('2d')?.getImageData(0, 0, canvas.width, rows).data ??
        new Uint8ClampedArray();
      const tally = { peach: 0, pale: 0, x: 0, y: 0, sum: 0 };
      for (let i = 0; i < data.length; i += 4) {
        const [r = 0, g = 0, b = 0, a = 0] = data.subarray(i, i + 4);
        if (a < 200) {
          continue;
        }
        tally.sum += r + g + b;
        if (r > 200 && g > 85 && g < 185 && b < 135 && r - b > 90) {
          tally.peach += 1;
          tally.x += ((i / 4) % canvas.width) / canvas.width;
          tally.y += Math.floor(i / 4 / canvas.width) / canvas.height;
        } else if (r > 195 && g > 195 && b > 190) {
          tally.pale += 1;
        }
      }
      tally.x /= tally.peach || 1;
      tally.y /= tally.peach || 1;
      return tally;
    });

  /** Open a page with the clock stopped at a time, footer picture drawn finished. */
  const openAt = async (page: Page, hhmm: string, path = '/about') => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.setFixedTime(at(hhmm));
    await page.goto(path);
    await hillsOf(page).scrollIntoViewIfNeeded();
    await expect(hillsOf(page)).toHaveAttribute('data-minute', MINUTE);
    // The picture is only worked out once the footer is near.
    await expect(hillsOf(page)).toHaveAttribute('data-hills', 'grown');
  };

  test('light theme has a peach sun; dark theme has a pale moon and stars instead', async ({
    page,
  }) => {
    await openAt(page, '12:00');
    await expect(hillsOf(page)).toHaveAttribute('data-sky', 'sun');
    await expect(hillsOf(page)).toHaveAccessibleName(UNDER_SUN);
    const day = await skyTally(page);
    expect(day.peach).toBeGreaterThan(500);

    await switchTo(page, 'night');
    await expect(hillsOf(page)).toHaveAttribute('data-sky', 'moon');
    await expect(hillsOf(page)).toHaveAccessibleName(UNDER_MOON);
    // The button is at the top; the picture is repainted on the way back down.
    await hillsOf(page).scrollIntoViewIfNeeded();
    await expect.poll(async () => (await skyTally(page)).peach).toBe(0);
    const night = await skyTally(page);
    expect(night.pale).toBeGreaterThan(300);
  });

  test('a chosen time of day sets the sky, even when the clock disagrees', async ({
    page,
  }) => {
    // Midday by the clock.
    await openAt(page, '12:00');
    await expect(hillsOf(page)).toHaveAttribute('data-minute', '720');
    const noon = await skyTally(page);

    // Evening by choice: the sun goes low on the right, the light changes.
    await switchTo(page, 'evening');
    await expect(hillsOf(page)).toHaveAttribute('data-minute', '1035');
    // The button is at the top; the picture is repainted on the way back down.
    await hillsOf(page).scrollIntoViewIfNeeded();
    await expect
      .poll(async () => (await skyTally(page)).x)
      .toBeGreaterThan(0.7);
    const evening = await skyTally(page);
    expect(evening.y).toBeGreaterThan(noon.y + 0.08);
    expect(evening.sum).not.toBe(noon.sum);

    await switchTo(page, 'night');
    await expect(hillsOf(page)).toHaveAttribute('data-minute', '1380');
    await expect(hillsOf(page)).toHaveAttribute('data-sky', 'moon');

    await switchTo(page, 'morning');
    await expect(hillsOf(page)).toHaveAttribute('data-minute', '450');
    await hillsOf(page).scrollIntoViewIfNeeded();
    await expect.poll(async () => (await skyTally(page)).x).toBeLessThan(0.3);

    // Back to day, which the clock agrees with: the real minute again.
    await switchTo(page, 'day');
    await expect(hillsOf(page)).toHaveAttribute('data-minute', '720');
  });

  test('the sun sits where the local clock puts it', async ({ browser }) => {
    const sunAt = async (hhmm: string) => {
      const context = await browser.newContext({
        timezoneId: ZONE,
        viewport: { width: 1440, height: 900 },
      });
      const page = await context.newPage();
      await openAt(page, hhmm);
      const tally = await skyTally(page);
      await context.close();
      return tally;
    };
    const morning = await sunAt('07:00');
    const noon = await sunAt('12:00');
    const evening = await sunAt('17:00');
    expect(morning.x).toBeLessThan(0.3);
    expect(noon.x).toBeGreaterThan(0.45);
    expect(noon.x).toBeLessThan(0.55);
    expect(evening.x).toBeGreaterThan(0.7);
    // Low near sunrise and sunset, high at midday.
    expect(noon.y).toBeLessThan(morning.y - 0.08);
    expect(noon.y).toBeLessThan(evening.y - 0.08);
    // And the light on the hills is not the same at the three hours.
    expect(new Set([morning.sum, noon.sum, evening.sum]).size).toBe(3);
  });

  test('the picture follows the clock a minute at a time, only while it is on screen', async ({
    page,
  }) => {
    await page.clock.install({ time: at('12:00') });
    await page.goto('/about');
    const hills = hillsOf(page);
    await hills.scrollIntoViewIfNeeded();
    await expect(hills).toHaveAttribute('data-minute', '720');

    await page.clock.fastForward('30:00');
    await expect(hills).toHaveAttribute('data-minute', '750');

    // Scrolled away, the clock goes on but the picture is left alone.
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(hills).not.toBeInViewport();
    await page.clock.fastForward('30:00');
    await page.clock.fastForward('02:00');
    await expect(hills).toHaveAttribute('data-minute', '750');

    // Back in view it catches up at once.
    await hills.scrollIntoViewIfNeeded();
    await expect(hills).toHaveAttribute('data-minute', '782');
  });

  test('reduced motion keeps the hour the picture was drawn at', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install({ time: at('12:00') });
    await page.goto('/about');
    const hills = hillsOf(page);
    await hills.scrollIntoViewIfNeeded();
    await expect(hills).toHaveAttribute('data-minute', '720');
    await expect(hills).toHaveAttribute('data-hills', 'grown');
    const before = await skyTally(page);
    await page.clock.fastForward('45:00');
    await page.clock.fastForward('02:00');
    await expect(hills).toHaveAttribute('data-minute', '720');
    expect(await skyTally(page)).toEqual(before);
  });
});

test.describe('home sky', () => {
  test.use({ timezoneId: ZONE });
  // Midday by the clock, so a first visit shows the day look.
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(clockAt('12:00'));
  });

  type Box = { x: number; y: number; width: number; height: number };
  type Target = ReturnType<Page['locator']>;
  const overlap = (a: Box, b: Box) =>
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height;

  const boxOf = async (target: Target) => {
    const box = await target.boundingBox();
    expect(box).not.toBeNull();
    return box as Box;
  };

  /**
   * The box round the words themselves. A heading's own box is wider than its
   * words when the lines are balanced, and the sky may use that empty part.
   */
  const wordsOf = (target: Target) =>
    target.evaluate((el): Box => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const rects = [...range.getClientRects()];
      const left = Math.min(...rects.map((r) => r.left));
      const top = Math.min(...rects.map((r) => r.top));
      return {
        x: left,
        y: top,
        width: Math.max(...rects.map((r) => r.right)) - left,
        height: Math.max(...rects.map((r) => r.bottom)) - top,
      };
    });

  /** How each moving part of the little sky is animated right now. */
  const motion = (page: Page) =>
    page.getByTestId('hero-sky').evaluate((sky) =>
      [...sky.querySelectorAll('canvas')].map((canvas) => ({
        part: canvas.dataset.part ?? '',
        left: canvas.getBoundingClientRect().left,
        animations: canvas.getAnimations().map((animation) => ({
          state: animation.playState,
          iterations: animation.effect?.getComputedTiming().iterations,
        })),
      }))
    );

  /** Painted pixels on one canvas of the little sky, and the sum of their colour. */
  const painted = (page: Page, part: string) =>
    page
      .locator(`[data-testid="hero-sky"] canvas[data-part="${part}"]`)
      .evaluate((canvas: HTMLCanvasElement) => {
        const data =
          canvas
            .getContext('2d')
            ?.getImageData(0, 0, canvas.width, canvas.height).data ??
          new Uint8ClampedArray();
        const seen = { count: 0, red: 0, blue: 0 };
        for (let i = 3; i < data.length; i += 4) {
          if ((data.at(i) ?? 0) > 0) {
            seen.count += 1;
            seen.red += data.at(i - 3) ?? 0;
            seen.blue += data.at(i - 1) ?? 0;
          }
        }
        return seen;
      });

  test('on phones the sky fits between the header and title, with stars down the page at night', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();
    await openWithChoice(page, 'night', '/');
    await expect(page.locator('html')).toHaveClass(DARK);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const sky = page.getByTestId('hero-sky');
    await expect(sky).toHaveAttribute('data-painted', 'night');
    const strip = await boxOf(sky);
    const header = await boxOf(page.getByRole('banner'));
    const title = await boxOf(page.locator('h1'));
    expect(strip.y).toBeGreaterThanOrEqual(header.y + header.height);
    expect(strip.y + strip.height).toBeLessThan(title.y);
    expect((await painted(page, 'stars')).count).toBeGreaterThan(0);
    expect((await painted(page, 'cloud-27')).count).toBeGreaterThan(0);
    expect((await painted(page, 'birds')).count).toBeGreaterThan(0);
    await expect(page.locator('.site-frame')).toHaveCSS(
      'background-image',
      NIGHT_SKY
    );
    await switchTo(page, 'day');
    await expect(page.locator('.site-frame')).toHaveCSS(
      'background-image',
      'none'
    );
    await context.close();
  });

  test('the sky stays above the title on narrow tablets', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const sky = page.getByTestId('hero-sky');
    for (const width of [761, 820, 900, 1023]) {
      await page.setViewportSize({ width, height: 1024 });
      await expect(sky).toBeVisible();
      const strip = await boxOf(sky);
      const header = await boxOf(page.getByRole('banner'));
      const title = await boxOf(page.locator('h1'));
      expect(strip.y).toBeGreaterThanOrEqual(header.y + header.height);
      expect(strip.y + strip.height).toBeLessThan(title.y);
      expect((await painted(page, 'cloud-58')).count).toBeGreaterThan(100);
    }
  });

  for (const width of [1024, 1079, 1100, 1440, 1920]) {
    test(`at ${width}px the sky starts a small gap after the words and keeps clear of the controls`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      const sky = page.getByTestId('hero-sky');
      await expect(sky).toBeVisible();
      await expect(sky).toHaveAttribute('data-painted', 'day');
      await expect(sky).toHaveAttribute('aria-hidden', 'true');
      const skyBox = await boxOf(sky);
      const title = await wordsOf(page.getByRole('heading', { level: 1 }));
      const intro = await wordsOf(page.locator('main h1 + p'));
      const listen = await boxOf(page.getByRole('button', { name: 'Listen' }));
      const replay = await boxOf(page.getByRole('button', { name: 'Replay' }));
      for (const box of [title, intro, listen, replay]) {
        expect(overlap(skyBox, box)).toBe(false);
      }
      // A small space after the longest line of words, not a wide one.
      const wordsEnd = Math.max(title.x + title.width, intro.x + intro.width);
      expect(skyBox.x - wordsEnd).toBeGreaterThanOrEqual(24);
      expect(skyBox.x - wordsEnd).toBeLessThanOrEqual(48);
      // The controls and the ruler under them are wholly below the sky.
      expect(skyBox.y + skyBox.height).toBeLessThanOrEqual(listen.y);
      // It takes no room: the page is no wider than the window.
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth
        )
      ).toBe(true);
      // Four clouds and the flock, every one drawn and inside the sky.
      const parts = await motion(page);
      const clouds = parts.filter((p) => p.part.startsWith('cloud-'));
      expect(clouds).toHaveLength(4);
      for (const cloud of clouds) {
        expect((await painted(page, cloud.part)).count).toBeGreaterThan(100);
        expect(cloud.left).toBeGreaterThanOrEqual(skyBox.x);
        expect(cloud.left).toBeLessThan(skyBox.x + skyBox.width);
      }
      expect((await painted(page, 'birds')).count).toBeGreaterThan(10);
    });
  }

  test('the sky does not move the title', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const title = page.getByRole('heading', { level: 1 });
    const controls = page.getByRole('button', { name: 'Listen' });
    await expect(page.getByTestId('hero-sky')).toHaveAttribute(
      'data-painted',
      'day'
    );
    const before = [await boxOf(title), await boxOf(controls)];
    await page.getByTestId('hero-sky').evaluate((sky) => sky.remove());
    expect([await boxOf(title), await boxOf(controls)]).toEqual(before);
  });

  test('the clouds take the colour of the time of day; stars come out only at night', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const sky = page.getByTestId('hero-sky');
    await expect(sky).toHaveAttribute('data-painted', 'day');
    expect((await painted(page, 'stars')).count).toBe(0);
    const day = await painted(page, 'cloud-11');
    // Blue-grey by day.
    expect(day.blue).toBeGreaterThan(day.red);

    await switchTo(page, 'evening');
    await expect(sky).toHaveAttribute('data-painted', 'evening');
    const evening = await painted(page, 'cloud-11');
    // Warm in the evening.
    expect(evening.red).toBeGreaterThan(evening.blue);
    expect((await painted(page, 'stars')).count).toBe(0);

    await switchTo(page, 'night');
    await expect(sky).toHaveAttribute('data-painted', 'night');
    expect((await painted(page, 'stars')).count).toBeGreaterThan(20);

    await switchTo(page, 'morning');
    await expect(sky).toHaveAttribute('data-painted', 'morning');
    const morning = await painted(page, 'cloud-11');
    expect(morning.red).toBeGreaterThan(morning.blue);
    expect((await painted(page, 'stars')).count).toBe(0);
  });

  test('clouds drift and the birds cross once; off screen everything pauses', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByTestId('hero-sky')).toHaveAttribute(
      'data-painted',
      'day'
    );
    await expect(page.getByTestId('hero-sky')).toHaveAttribute('data-seen', '');
    const parts = await motion(page);
    const clouds = parts.filter((p) => p.part.startsWith('cloud-'));
    expect(clouds).toHaveLength(4);
    for (const cloud of clouds) {
      expect(cloud.animations).toEqual([
        { state: 'running', iterations: Number.POSITIVE_INFINITY },
      ]);
    }
    const birds = parts.find((p) => p.part === 'birds');
    expect(birds?.animations.map((a) => a.iterations)).toEqual([1]);

    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight)
    );
    await expect(page.getByTestId('hero-sky')).toHaveAttribute(
      'data-paused',
      ''
    );
    const away = await motion(page);
    expect(
      away
        .filter((p) => p.part.startsWith('cloud-'))
        .every((p) => p.animations.every((a) => a.state === 'paused'))
    ).toBe(true);
  });

  test('with reduced motion nothing beside the title moves', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByTestId('hero-sky')).toHaveAttribute(
      'data-painted',
      'day'
    );
    const first = await motion(page);
    expect(first.every((p) => p.animations.length === 0)).toBe(true);
    await page.waitForTimeout(600);
    expect(await motion(page)).toEqual(first);
    // The birds are there, at rest, not waiting off stage.
    const sky = await boxOf(page.getByTestId('hero-sky'));
    const birds = first.find((p) => p.part === 'birds');
    expect(birds?.left).toBeGreaterThan(sky.x);
    expect(birds?.left).toBeLessThan(sky.x + sky.width);
  });
});

test.describe('footer sky', () => {
  test.use({ timezoneId: ZONE });
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(clockAt('12:00'));
  });

  type Box = { x: number; y: number; width: number; height: number };
  const overlap = (a: Box, b: Box) =>
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height;
  const boxOf = async (target: ReturnType<Page['locator']>) => {
    const box = await target.boundingBox();
    expect(box).not.toBeNull();
    return box as Box;
  };

  /** Each canvas of the footer sky: shown or not, drawn or not, and how it is animated. */
  const parts = (page: Page) =>
    page.getByTestId('footer-sky').evaluate((sky) =>
      [...sky.querySelectorAll('canvas')].map((canvas) => {
        const data =
          canvas
            .getContext('2d')
            ?.getImageData(0, 0, canvas.width, canvas.height).data ??
          new Uint8ClampedArray();
        let drawn = 0;
        let alpha = 0;
        for (let i = 3; i < data.length; i += 4) {
          drawn += (data.at(i) ?? 0) > 0 ? 1 : 0;
          alpha += data.at(i) ?? 0;
        }
        const style = getComputedStyle(canvas);
        return {
          part: canvas.dataset.part ?? '',
          shown: style.display !== 'none' && style.visibility !== 'hidden',
          drawn,
          alpha,
          left: canvas.getBoundingClientRect().left,
          animations: canvas.getAnimations().map((animation) => ({
            state: animation.playState,
            iterations: animation.effect?.getComputedTiming().iterations,
          })),
        };
      })
    );
  const cloudsOf = (all: Awaited<ReturnType<typeof parts>>) =>
    all.filter((p) => p.part.startsWith('cloud-') && p.shown);
  const birdsOf = (all: Awaited<ReturnType<typeof parts>>) =>
    all.find((p) => p.part === 'birds');

  /** Open an inner page and bring the footer picture into view. */
  const openFooter = async (page: Page, path = '/projects') => {
    await page.goto(path);
    const sky = page.getByTestId('footer-sky');
    await page.getByRole('img', { name: TEA_HILLS }).scrollIntoViewIfNeeded();
    await expect(sky).toHaveAttribute('data-painted', MINUTE_OR_TIME);
    return sky;
  };

  /** How many dots are drawn on the footer clouds that are shown, all together. */
  const cloudDots = async (page: Page) =>
    cloudsOf(await parts(page)).reduce((sum, cloud) => sum + cloud.drawn, 0);

  test('clouds grown a few dots at a time end up the same as clouds drawn at once', async ({
    page,
    browser,
  }) => {
    /** The picture on each cloud canvas, once the clouds are all out. */
    const pictures = async (target: Page) => {
      const sky = await openFooter(target);
      await expect(sky).toHaveAttribute('data-clouds', 'out', GROWN);
      return sky.evaluate((el) =>
        [...el.querySelectorAll<HTMLCanvasElement>('canvas.sky-cloud')].map(
          (canvas) => canvas.toDataURL()
        )
      );
    };
    const grown = await pictures(page);
    const context = await browser.newContext({
      reducedMotion: 'reduce',
      timezoneId: ZONE,
    });
    const calm = await context.newPage();
    await calm.clock.setFixedTime(clockAt('12:00'));
    const atOnce = await pictures(calm);
    await context.close();
    expect(grown.length).toBeGreaterThan(0);
    expect(grown).toEqual(atOnce);
  });

  test('clouds drift over the hills on an inner page and the birds cross once', async ({
    page,
  }) => {
    const sky = await openFooter(page);
    await expect(sky).toBeVisible();
    await expect(sky).toHaveAttribute('aria-hidden', 'true');
    await expect(sky).toHaveAttribute('data-painted', 'day');
    await expect(sky).toHaveAttribute('data-clouds', 'out', GROWN);
    await expect(sky).toHaveAttribute('data-seen', '');
    const all = await parts(page);
    const clouds = cloudsOf(all);
    expect(clouds).toHaveLength(4);
    for (const cloud of clouds) {
      expect(cloud.drawn).toBeGreaterThan(80);
      expect(cloud.animations).toEqual([
        { state: 'running', iterations: Number.POSITIVE_INFINITY },
      ]);
    }
    const birds = birdsOf(all);
    expect(birds?.drawn).toBeGreaterThan(10);
    expect(birds?.animations.map((a) => a.iterations)).toEqual([1]);
  });

  test('the sky waits for the hills: no clouds while they grow, then clouds, then birds; a click replays it', async ({
    page,
  }) => {
    await page.goto('/projects');
    const sky = page.getByTestId('footer-sky');
    const hills = page.getByRole('img', { name: TEA_HILLS });
    // Before the footer is reached nothing has started.
    await expect(hills).toHaveAttribute('data-hills', 'waiting');
    await expect(sky).toHaveAttribute('data-clouds', 'waiting');
    expect(await cloudDots(page)).toBe(0);

    await hills.scrollIntoViewIfNeeded();
    await expect(hills).toHaveAttribute('data-hills', 'growing');
    // The hills are generating: the sky over them is still empty and still.
    expect(await cloudDots(page)).toBe(0);
    await expect(sky).toHaveAttribute('data-clouds', 'waiting');
    await expect(sky).not.toHaveAttribute('data-seen', '');
    const held = cloudsOf(await parts(page));
    expect(held).toHaveLength(4);
    expect(
      held.every((c) => c.animations.every((a) => a.state === 'paused'))
    ).toBe(true);

    // The hills finish, then the clouds grow in dot by dot.
    await expect(hills).toHaveAttribute('data-hills', 'grown', GROWN);
    await expect(sky).toHaveAttribute('data-clouds', 'growing');
    await expect.poll(() => cloudDots(page)).toBeGreaterThan(0);
    const partWay = await cloudDots(page);
    await expect(sky).toHaveAttribute('data-clouds', 'out', GROWN);
    const full = await cloudDots(page);
    expect(full).toBeGreaterThan(400);
    expect(partWay).toBeLessThanOrEqual(full);
    // Only now do they drift, and the birds set off.
    await expect(sky).toHaveAttribute('data-seen', '');
    const out = await parts(page);
    expect(
      cloudsOf(out).every((c) =>
        c.animations.every((a) => a.state === 'running')
      )
    ).toBe(true);
    expect(birdsOf(out)?.animations.map((a) => a.iterations)).toEqual([1]);

    // A click on the caption replays the lot in the same order.
    await page.getByRole('button', { name: 'Grow the hills again' }).click();
    await expect(hills).toHaveAttribute('data-hills', 'growing');
    await expect(sky).toHaveAttribute('data-clouds', 'waiting');
    expect(await cloudDots(page)).toBe(0);
    await expect(sky).not.toHaveAttribute('data-seen', '');
    await expect(sky).toHaveAttribute('data-clouds', 'out', GROWN);
    expect(await cloudDots(page)).toBe(full);
    await expect(sky).toHaveAttribute('data-seen', '');
  });

  test('the hills keep growing when the minute turns part-way', async ({
    page,
  }) => {
    await page.clock.install({ time: new Date('2026-12-08T12:02:30+06:00') });
    await page.goto('/projects');
    const sky = page.getByTestId('footer-sky');
    const hills = page.getByRole('img', { name: TEA_HILLS });
    await expect(hills).toHaveAttribute('data-minute', '722');
    // Stop the clock two seconds before 12:03 and bring the hills into view.
    await page.clock.pauseAt(new Date('2026-12-08T12:02:58+06:00'));
    await hills.scrollIntoViewIfNeeded();
    await expect(hills).toHaveAttribute('data-hills', 'growing');
    // 2.5 of the 2.8 seconds of growing, with the turn of the minute inside them.
    await page.clock.runFor(2500);
    await expect(hills).toHaveAttribute('data-minute', '723');
    await expect(hills).toHaveAttribute('data-hills', 'growing');
    await expect(sky).toHaveAttribute('data-clouds', 'waiting');
    expect(await cloudDots(page)).toBe(0);
    await page.clock.runFor(1000);
    await expect(hills).toHaveAttribute('data-hills', 'grown');
  });

  test('the birds wait until the sky itself is in view, not only the hills', async ({
    page,
  }) => {
    // A window so short that the foot of the picture fills it: the hills are
    // in view and grow, while the sky above them is still off screen.
    await page.setViewportSize({ width: 1366, height: 250 });
    await page.goto('/projects');
    const sky = page.getByTestId('footer-sky');
    const hills = page.getByRole('img', { name: TEA_HILLS });
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight)
    );
    await expect(sky).not.toBeInViewport();
    await expect(hills).toHaveAttribute('data-hills', 'grown', GROWN);
    await expect(sky).toHaveAttribute('data-clouds', 'out', GROWN);
    await expect(sky).not.toHaveAttribute('data-seen', '');
    // Scroll the sky in: now the birds set off.
    await sky.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await expect(sky).toBeInViewport({ ratio: 0.9 });
    await expect(sky).toHaveAttribute('data-seen', '');
    // A replay holds them back again until the clouds are out.
    await page.getByRole('button', { name: 'Grow the hills again' }).click();
    await expect(sky).not.toHaveAttribute('data-seen', '');
    await expect(sky).toHaveAttribute('data-seen', '', GROWN);
  });

  test('the footer sky keeps to the sky: behind the hills, clear of the text and the chips', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const sky = await openFooter(page);
    const footer = page.getByRole('contentinfo');
    const skyBox = await boxOf(sky);
    const hills = await boxOf(page.getByRole('img', { name: TEA_HILLS }));
    // Inside the picture, and only its upper part.
    expect(skyBox.y).toBeGreaterThanOrEqual(hills.y);
    expect(skyBox.height).toBeLessThan(hills.height * 0.5);
    for (const target of [
      footer.getByText('Thanks for reading.'),
      footer.getByRole('link', { name: 'Google Scholar' }),
      footer.getByRole('link', { name: 'Projects' }),
      footer.getByText('Tea hills, Sylhet'),
      footer.getByText('Shakirul Hasan Khan', { exact: false }).last(),
    ]) {
      expect(overlap(skyBox, await boxOf(target))).toBe(false);
    }
    // The hills canvas, with the sun or moon on it, is stacked over the sky.
    const stacking = await page.evaluate(() => {
      const z = (el: Element | null) =>
        Number(el ? getComputedStyle(el).zIndex : Number.NaN);
      return {
        sky: z(document.querySelector('[data-testid="footer-sky"]')),
        hills: z(document.querySelector('footer canvas[role="img"]')),
      };
    });
    expect(stacking.hills).toBeGreaterThan(stacking.sky);
    // The two captions stay on top of the picture, readable.
    const onTop = await page.evaluate(() =>
      [...document.querySelectorAll('footer [data-chip]')].map((chip) => {
        const box = chip.getBoundingClientRect();
        return (
          document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2
          ) === chip
        );
      })
    );
    expect(onTop).toEqual([true, true]);
    // It takes no room: the picture is the height it always was.
    await sky.evaluate((el) => el.remove());
    expect(await boxOf(page.getByRole('img', { name: TEA_HILLS }))).toEqual(
      hills
    );
  });

  test('with reduced motion the footer sky is still', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openFooter(page);
    // Hills and clouds are simply there from the start.
    await expect(page.getByRole('img', { name: TEA_HILLS })).toHaveAttribute(
      'data-hills',
      'grown'
    );
    await expect(page.getByTestId('footer-sky')).toHaveAttribute(
      'data-clouds',
      'out'
    );
    const first = await parts(page);
    expect(cloudsOf(first)).toHaveLength(4);
    expect(cloudsOf(first).every((cloud) => cloud.drawn > 80)).toBe(true);
    expect(first.every((p) => p.animations.length === 0)).toBe(true);
    // The birds are there, at rest.
    expect(birdsOf(first)?.shown).toBe(true);
    expect(birdsOf(first)?.drawn).toBeGreaterThan(10);
    await page.waitForTimeout(600);
    expect(await parts(page)).toEqual(first);
  });

  test('at night there are no birds and the clouds are very faint', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const sky = await openFooter(page);
    await expect(sky).toHaveAttribute('data-clouds', 'out');
    const day = await parts(page);
    await switchTo(page, 'night');
    await expect(sky).toHaveAttribute('data-painted', 'night');
    const night = await parts(page);
    expect(birdsOf(night)?.drawn).toBe(0);
    const dayCloud = cloudsOf(day).at(0);
    const nightCloud = cloudsOf(night).at(0);
    expect(nightCloud?.drawn).toBeGreaterThan(0);
    // Less than a quarter as strong as by day.
    expect(nightCloud?.alpha).toBeLessThan((dayCloud?.alpha ?? 0) / 4);
    // And nothing of its own for stars: the picture paints those.
    expect(night.find((p) => p.part === 'stars')?.drawn).toBe(0);
  });

  test('a phone gets two clouds in the footer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openFooter(page);
    expect(cloudsOf(await parts(page))).toHaveLength(2);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
    ).toBe(true);
  });

  test('off screen the footer sky is paused', async ({ page }) => {
    const sky = await openFooter(page);
    await expect(sky).toHaveAttribute('data-clouds', 'out', GROWN);
    await expect(sky).not.toHaveAttribute('data-paused', '');
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(sky).toHaveAttribute('data-paused', '');
    const away = cloudsOf(await parts(page));
    expect(
      away.every((p) => p.animations.every((a) => a.state === 'paused'))
    ).toBe(true);
  });
});
