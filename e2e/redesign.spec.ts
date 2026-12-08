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
