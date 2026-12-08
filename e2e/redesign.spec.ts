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
const SCRIPT_CHUNK = /\/_next\/static\/.*\.js(\?.*)?$/;
const NOTES_TAB = /^Notes · \d+$/;
const DARK = /dark/;
const TO_DARK = /Switch to the dark theme/;
const TOGGLE = /Switch to the/;
const ASK_LABEL = 'Your turn. Ask something.';
const OUT_OF_SCOPE =
  "I can only answer from what's on this site. Try one of the questions below, or write to hi@shakirul.com.";
const SLOW_REPLY_MS = 500;
const AWAY_REPLY_MS = 1500;
const STALL_TIMEOUT_MS = 15_000;
const SLOW_START_TIMEOUT_MS = 20_000;
const PAST_FALLBACK_MS = 2500;
const SHORT_WINDOW = { width: 1366, height: 600 };
const ONE_SCREEN = 600;
const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;
const HTTP_SERVER_ERROR = 500;
const HTTP_UNAVAILABLE = 503;
const TWELVE_THINGS = /^Twelve things so far\./;
const EIGHT_ROLES = /^Eight roles since 2020\./;
const MINUTE = /^\d+$/;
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

test.describe('about', () => {
  test('a shared link to about carries its own title and address', async ({
    page,
  }) => {
    await page.goto('/about');
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      'About | Shakirul Hasan Khan'
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      'https://shakirul.com/about'
    );
    await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute(
      'content',
      'About | Shakirul Hasan Khan'
    );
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
    await expect(page.locator('article')).toHaveCount(4);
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

  test('unknown project gets the 404 page', async ({ page }) => {
    await page.goto('/projects/nope');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Is this page here?' })
    ).toBeVisible();
  });
});

test.describe('home', () => {
  test('home is complete without scripts', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.getByText('The dates are in the resume.')).toBeVisible();
    await expect(page.getByText('Sylhet, Bangladesh.')).toBeVisible();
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
    await expect(page.getByTestId('status')).toHaveText('Noted');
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
    await page.getByRole('button', { name: 'Notes · 16' }).click();
    await expect(
      page.getByRole('heading', { name: 'Notes', exact: true })
    ).toBeVisible();
    await expect(page.getByText('Who are you?')).toBeHidden();
    await context.close();
  });
});

test.describe('home playback', () => {
  test('first visit plays, skip finishes, reload stays finished', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByTestId('status')).toHaveText('Listening');
    await page.getByRole('button', { name: 'Skip to notes' }).click();
    await expect(page.getByTestId('status')).toHaveText('Noted');
    await expect(page.locator('[data-seg][data-state="w"]')).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId('status')).toHaveText('Noted');
    await page.getByRole('button', { name: 'Replay' }).click();
    await expect(page.getByTestId('status')).toHaveText('Listening');
  });

  test('the opening finishes by itself', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 4000 });
    await page.goto('/');
    await expect(page.getByTestId('status')).toHaveText('Noted', {
      timeout: 25_000,
    });
  });

  test('the opening waits until its first question is on screen', async ({
    page,
  }) => {
    // A short window: the first question starts below the fold.
    await page.setViewportSize(SHORT_WINDOW);
    await page.goto('/');
    await expect(page.getByTestId('status')).toHaveText('Listening');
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
    await expect(page.getByTestId('status')).toHaveText('Listening');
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
    // The gate hides the conversation while it waits for the page's scripts,
    await expect(line).toHaveCSS('opacity', '0');
    // and gives up after four seconds so the content is never lost.
    await expect(line).toHaveCSS('opacity', '1', { timeout: 6000 });
  });

  test('a first visit that arrives from another page still plays', async ({
    page,
  }) => {
    await page.goto('/about');
    await page.getByRole('link', { name: 'Shakirul Hasan Khan' }).click();
    await expect(page.getByTestId('status')).toHaveText('Listening');
  });

  test('opening the notes tab on a phone finishes the playback', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByTestId('status')).toHaveText('Listening');
    await page.getByRole('button', { name: NOTES_TAB }).click();
    await expect(page.getByTestId('status')).toHaveText('Noted');
    await expect(
      page.getByRole('button', { name: 'Notes · 16' })
    ).toBeVisible();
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

  test('skip to notes stops the voice', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Listen', exact: true }).click();
    await expect(page.getByTestId('status')).toHaveText('Speaking');
    await page.getByRole('button', { name: 'Skip to notes' }).click();
    await expect(page.getByTestId('status')).toHaveText('Noted');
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
    await expect(page.getByTestId('status')).toHaveText('Speaking');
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

  test('leaving mid-Listen and coming back shows it paused', async ({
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
    await page.goBack();
    await expect(page.getByTestId('status')).toHaveText('Paused');
    expect(await voicePaused(page)).toBe(true);
    await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
    await page.getByRole('button', { name: 'Resume' }).click();
    await expect(page.getByTestId('status')).toHaveText('Speaking');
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
      await expect(footer.getByRole('img', { name: TEA_HILLS })).toBeVisible();
    });
  }

  test('the hills are painted, and repainted for the dark theme', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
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
    const light = await corner();
    expect(light.painted).toBeGreaterThan(10_000);
    await page.getByRole('button', { name: TO_DARK }).click();
    await expect.poll(async () => (await corner()).sum).not.toBe(light.sum);
  });
});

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
      page.getByText("I can only answer from what's on this site.")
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
    await page.getByRole('button', { name: 'Notes · 17' }).click();
    await expect(
      page.getByText('Teaches Python and system design')
    ).toBeVisible();
    await context.close();
  });

  test('the route refuses a bad body and is not answering yet', async ({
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
  test.use({ timezoneId: 'Asia/Dhaka' });

  const at = (hhmm: string) => new Date(`2026-12-08T${hhmm}:00+06:00`);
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
  };

  test('light theme has a peach sun; dark theme has a pale moon and stars instead', async ({
    page,
  }) => {
    await openAt(page, '12:00');
    await expect(hillsOf(page)).toHaveAttribute('data-sky', 'sun');
    await expect(hillsOf(page)).toHaveAccessibleName(UNDER_SUN);
    const day = await skyTally(page);
    expect(day.peach).toBeGreaterThan(500);

    await page.getByRole('button', { name: TO_DARK }).click();
    await expect(hillsOf(page)).toHaveAttribute('data-sky', 'moon');
    await expect(hillsOf(page)).toHaveAccessibleName(UNDER_MOON);
    await expect.poll(async () => (await skyTally(page)).peach).toBe(0);
    const night = await skyTally(page);
    expect(night.pale).toBeGreaterThan(300);
  });

  test('the sun sits where the local clock puts it', async ({ browser }) => {
    const sunAt = async (hhmm: string) => {
      const context = await browser.newContext({
        timezoneId: 'Asia/Dhaka',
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
    const before = await skyTally(page);
    await page.clock.fastForward('45:00');
    await page.clock.fastForward('02:00');
    await expect(hills).toHaveAttribute('data-minute', '720');
    expect(await skyTally(page)).toEqual(before);
  });
});

test.describe('home sky', () => {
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

  /** Painted pixels on one canvas of the little sky. */
  const painted = (page: Page, part: string) =>
    page
      .locator(`[data-testid="hero-sky"] canvas[data-part="${part}"]`)
      .evaluate((canvas: HTMLCanvasElement) => {
        const data =
          canvas
            .getContext('2d')
            ?.getImageData(0, 0, canvas.width, canvas.height).data ??
          new Uint8ClampedArray();
        let count = 0;
        for (let i = 3; i < data.length; i += 4) {
          count += (data.at(i) ?? 0) > 0 ? 1 : 0;
        }
        return count;
      });

  test('a phone gets no clouds, birds or stars beside the title', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      colorScheme: 'dark',
    });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByTestId('hero-sky')).toBeHidden();
    // Nothing is even drawn: the canvases keep their untouched default size.
    expect(await painted(page, 'stars')).toBe(0);
    expect(await painted(page, 'cloud-11')).toBe(0);
    await context.close();
  });

  for (const width of [1100, 1440, 1920]) {
    test(`at ${width}px the sky keeps clear of the title, intro and controls`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      const sky = page.getByTestId('hero-sky');
      await expect(sky).toBeVisible();
      await expect(sky).toHaveAttribute('aria-hidden', 'true');
      const skyBox = await boxOf(sky);
      const title = page.getByRole('heading', { level: 1 });
      const intro = page.getByText('I build a meeting agent');
      const listen = page.getByRole('button', { name: 'Listen' });
      const replay = page.getByRole('button', { name: 'Replay' });
      const status = page.getByTestId('status');
      for (const target of [title, intro, listen, replay, status]) {
        expect(overlap(skyBox, await boxOf(target))).toBe(false);
      }
      // The controls and the ruler under them are wholly below the sky.
      const listenBox = await boxOf(listen);
      expect(skyBox.y + skyBox.height).toBeLessThanOrEqual(listenBox.y);
      // It takes no room: the page is no wider than the window.
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth
        )
      ).toBe(true);
      expect(await painted(page, 'cloud-11')).toBeGreaterThan(100);
      expect(await painted(page, 'birds')).toBeGreaterThan(10);
    });
  }

  test('the sky does not move the title', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const title = page.getByRole('heading', { level: 1 });
    const controls = page.getByRole('button', { name: 'Listen' });
    const before = [await boxOf(title), await boxOf(controls)];
    await page.getByTestId('hero-sky').evaluate((sky) => sky.remove());
    expect([await boxOf(title), await boxOf(controls)]).toEqual(before);
  });

  test('stars come out beside the title only in the dark theme', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const sky = page.getByTestId('hero-sky');
    await expect(sky).toHaveAttribute('data-painted', 'light');
    expect(await painted(page, 'stars')).toBe(0);
    await page.getByRole('button', { name: TO_DARK }).click();
    await expect(sky).toHaveAttribute('data-painted', 'dark');
    expect(await painted(page, 'stars')).toBeGreaterThan(20);
  });

  test('clouds drift and the birds cross once; off screen everything pauses', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByTestId('hero-sky')).toHaveAttribute(
      'data-painted',
      'light'
    );
    const parts = await motion(page);
    const clouds = parts.filter((p) => p.part.startsWith('cloud-'));
    expect(clouds).toHaveLength(3);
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
      'light'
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
