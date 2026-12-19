import { expect, type Page, test } from '@playwright/test';

const NOTES_TAB = /^Notes · \d+$/;

test.use({ viewport: { width: 375, height: 667 } });

async function openDemo(page: Page, slug: string) {
  await page.goto(`/projects/${slug}`);
  const demo = page.getByRole('region', { name: 'Interactive demo' });
  await expect(demo).toBeVisible();
  const description = page.getByRole('heading', { name: 'What does it do?' });
  const above = await description.boundingBox();
  const below = await demo.boundingBox();
  expect(above && below && above.y + above.height < below.y).toBe(true);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth)
  ).toBeLessThanOrEqual(375);
  return demo;
}

test('the first screenshot of a project is fetched at once, the rest when needed', async ({
  page,
}) => {
  await page.goto('/projects/claudebar');
  const shots = page.locator('main a[aria-label^="Enlarge"] img');
  await expect(shots.first()).not.toHaveAttribute('loading', 'lazy');
  // Asked for in the page's head, before the scripts that draw it have run.
  await expect(
    page.locator('link[rel="preload"][as="image"][imagesrcset*="claudebar"]')
  ).toHaveCount(1);
  await expect(shots.nth(1)).toHaveAttribute('loading', 'lazy');
});

test('a phone can switch panels deep down and seek through notes while paused', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByText('Who are you?')).toBeInViewport({
    timeout: 7000,
  });
  await expect(page.getByRole('button', { name: 'Menu' })).toHaveAttribute(
    'aria-expanded',
    'false'
  );
  await expect(page.locator('header nav a').first()).toBeHidden();
  await page.evaluate(() => window.scrollTo(0, 1800));
  // The number counts the notes landed so far, so it moves while playing.
  const notes = page.getByRole('button', { name: NOTES_TAB });
  await notes.click();
  await expect(page.locator('#notes h2')).toBeInViewport();
  await page.getByRole('button', { name: 'Listen', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Transcript', pressed: true })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Pause' }).click();
  await notes.click();
  const entries = page.locator('#notes [data-entry]');
  await expect(entries.first()).toBeHidden();
  await expect(
    page.getByText('Resume or skip to see the notes.')
  ).toBeVisible();
  const slider = page.getByRole('slider');
  await slider.press('PageUp');
  await slider.press('PageUp');
  await expect(entries.first()).toBeVisible();
  await expect(entries.last()).toBeHidden();
  await page.getByRole('button', { name: 'Transcript' }).click();
  await expect(page.locator('.inline-note').first()).toBeVisible();
  await slider.press('Home');
  await expect(page.locator('.inline-note').first()).toBeHidden();
});

test('all three ClaudeBar views open at their original proportions', async ({
  page,
}) => {
  await page.goto('/projects/claudebar');
  const thumbs = page.locator('main a img');
  await expect(thumbs).toHaveCount(3);
  await expect(thumbs.first()).toHaveCSS('object-fit', 'contain');
  await thumbs.nth(1).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('img')).toHaveAttribute(
    'alt',
    'ClaudeBar stats'
  );
  await dialog.getByText('models').click();
  await expect(dialog.getByRole('img')).toHaveAttribute(
    'alt',
    'ClaudeBar models'
  );
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('meeting tasks carry across devices and reset locally', async ({
  page,
}) => {
  const demo = await openDemo(page, 'ramble');
  await demo.getByRole('button', { name: 'Send the release notes' }).click();
  await demo.getByText('iPhone', { exact: true }).click();
  await expect(demo.locator('output')).toContainText(
    'iPhone · Session 042 · 1 of 2'
  );
  await demo.getByRole('button', { name: 'Reset' }).click();
  await expect(demo.locator('output')).toContainText('0 of 2');
});

test('Montu evicts the least recently watched video', async ({ page }) => {
  const demo = await openDemo(page, 'montu-mia');
  for (const name of [
    'Tea harvest',
    'Night train',
    'Tea harvest',
    'River boats',
  ]) {
    await demo.getByRole('button', { name }).click();
  }
  await expect(demo.locator('output')).toContainText('Replaced “Night train”');
  await expect(demo).toContainText('3 origin trips · 1 cache hit');
});

test('gg can select, merge and undo', async ({ page }) => {
  const demo = await openDemo(page, 'gg');
  await demo.getByText('Tighten the header').click();
  await expect(demo.locator('output')).toContainText('SiteHeader');
  await demo.getByText('Merge notes into main').click();
  await expect(demo.locator('output')).toContainText('share a tip');
  await demo.getByText('Undo merge').click();
  await expect(demo.getByText('Merge notes', { exact: true })).toHaveCount(0);
});

test('tracked newsletter clicks update the leader', async ({ page }) => {
  const demo = await openDemo(page, 'trak');
  await demo.getByText('Caching videos').click({ clickCount: 4 });
  await expect(demo.locator('output')).toHaveText(
    'Most clicks · Caching videos'
  );
});

test('ClaudeBar changes both window and model', async ({ page }) => {
  const demo = await openDemo(page, 'claudebar');
  await demo.getByText('Week', { exact: true }).click();
  await demo.getByText('Sonnet', { exact: true }).click();
  await expect(demo.locator('output')).toContainText('98k of 200k');
});

test('type.win ends after five seconds and resets', async ({ page }) => {
  const demo = await openDemo(page, 'type-win');
  await demo.getByRole('textbox').fill('tea');
  await expect(demo.locator('output')).toContainText(
    'Final score · 3 correct',
    { timeout: 8000 }
  );
  await demo.getByRole('button', { name: 'Reset' }).click();
  await expect(demo.getByRole('textbox')).toBeEditable();
});

test('Avro sample combines two words', async ({ page }) => {
  const demo = await openDemo(page, 'avro-silicon');
  await demo.getByRole('textbox').fill('ami bhalo');
  await expect(demo.locator('output')).toHaveText('আমি ভালো');
  await demo.getByRole('textbox').fill('baba');
  await expect(demo.locator('output')).toHaveText('বাবা');
});

test('Vocables saves mistakes to the review list', async ({ page }) => {
  const demo = await openDemo(page, 'vocables');
  for (const choice of ['Slow to act', 'Persistent', 'Practical']) {
    await demo.getByText(choice, { exact: true }).click();
    await demo
      .getByText(choice === 'Practical' ? 'See results' : 'Next word')
      .click();
  }
  await expect(demo.locator('output')).toHaveText('2 of 3 correct');
  await expect(demo).toContainText('succinct · Brief and clear');
});

test('Bochon compares different model outputs per sample', async ({ page }) => {
  const demo = await openDemo(page, 'bochon');
  await demo.getByText('Busy street').click();
  await expect(demo).toContainText('3 / 5 words wrong');
});

test('Profreach updates the filtered list', async ({ page }) => {
  const demo = await openDemo(page, 'profreach');
  await demo.getByText('Awaiting reply').click();
  await demo.getByRole('combobox').selectOption('Replied');
  await expect(demo.locator('output')).toContainText('caught up');
});

test('Coterm runs only the selected mock', async ({ page }) => {
  const demo = await openDemo(page, 'coterm');
  await demo.getByText('Read the start of a file').click();
  await demo.getByRole('combobox').selectOption('1');
  await demo.getByText('Run example').click();
  await expect(demo.locator('output')).toHaveText('# Portfolio');
});

test('Re:sume keeps earlier drafts', async ({ page }) => {
  const demo = await openDemo(page, 'resume');
  await demo.getByText('Save draft').click();
  await demo.getByRole('combobox').selectOption({ index: 1 });
  await demo.getByText('Save draft').click();
  await expect(demo.getByRole('listitem')).toHaveCount(2);
});

test('Try the demo on the index lands directly on the example', async ({
  page,
}) => {
  await page.goto('/projects');
  await page
    .getByRole('link', { name: 'Try the demo and read about Ramble' })
    .click();
  await expect(
    page.getByRole('region', { name: 'Interactive demo' })
  ).toBeInViewport();
  await expect(page.getByRole('link', { name: 'Source code' })).toHaveAttribute(
    'href',
    'https://github.com/KhanShaheb34/portfolio'
  );
});

test('an enlarged screenshot left open works again after Back and Forward', async ({
  page,
}) => {
  await page.goto('/projects');
  await page.locator('a[href="/projects/gg"]').first().click();
  await page.waitForURL('**/projects/gg');
  const first = page.locator('main a[aria-label^="Enlarge"]').first();
  await first.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.goBack();
  await page.waitForURL('**/projects');
  await page.goForward();
  await page.waitForURL('**/projects/gg');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await first.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('a click outside an enlarged screenshot closes it', async ({ page }) => {
  await page.goto('/projects/gg');
  await page.locator('main a[aria-label^="Enlarge"]').first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.mouse.click(4, 4);
  await expect(dialog).toBeHidden();
});

test('Vocables keeps keyboard focus through each question', async ({
  page,
}) => {
  const demo = await openDemo(page, 'vocables');
  await demo.getByRole('button', { name: 'Brief and clear' }).focus();
  await page.keyboard.press('Enter');
  await expect(demo.getByRole('button', { name: 'Next word' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(
    demo.getByRole('button', { name: 'Easily distracted' })
  ).toBeFocused();
  // Answer and move on twice more, by keyboard alone.
  await page.keyboard.press('Enter', { delay: 20 });
  await page.keyboard.press('Enter', { delay: 20 });
  await page.keyboard.press('Enter', { delay: 20 });
  await page.keyboard.press('Enter', { delay: 20 });
  await expect(demo.locator('output')).toHaveText('1 of 3 correct');
  await expect(demo.locator('output')).toBeFocused();
});

test('in high-contrast mode a selected demo button looks different', async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: 'active' });
  const demo = await openDemo(page, 'ramble');
  const fill = (name: string) =>
    demo
      .getByRole('button', { name, exact: true })
      .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await fill('Mac')).not.toBe(await fill('iPhone'));
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });
  test('the projects list does not offer demos that cannot run', async ({
    page,
  }) => {
    await page.goto('/projects');
    await expect(page.locator('a[href="/projects/gg"]')).toBeVisible();
    await expect(page.getByText('Try the demo')).toHaveCount(12);
    await expect(page.getByText('Try the demo').first()).toBeHidden();
  });
});
