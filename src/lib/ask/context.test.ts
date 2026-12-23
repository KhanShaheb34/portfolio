import { expect, test } from 'bun:test';
import { pageUrl } from '@/lib/share';
import { buildSiteContext, notesText } from './context';

test('context carries the facts the agent may use', () => {
  const context = buildSiteContext();
  for (const fact of [
    'Peaches',
    'Montu Mia',
    'Shahjalal University',
    'hi@shakirul.com',
    'Kaz Software',
  ]) {
    expect(context).toContain(fact);
  }
  expect(context.length).toBeLessThan(40_000);
});

test('context gives the addresses a visitor may ask for', () => {
  const context = buildSiteContext();
  for (const address of [
    // Pages of this site sit on whichever domain this build serves.
    pageUrl('/resume'),
    pageUrl('/photos'),
    pageUrl('/posts/confusion-about-load-balancers'),
    'https://interactivecares.com/recorded-events/502',
    'https://montumia.com',
  ]) {
    expect(context).toContain(address);
  }
});

test('context leaves out what only the page needs', () => {
  const context = buildSiteContext();
  // Timings, image paths and internal flags are not facts about the person.
  expect(context).not.toContain('silentDuration');
  expect(context).not.toContain('.webp');
  expect(context).not.toContain('[object Object]');
  expect(context).not.toContain('undefined');
});

test('personal notes are listed by section, and empty sections are left out', () => {
  const text = notesText([
    { title: 'Availability', facts: ['Open to remote roles.', '  '] },
    { title: 'Favourites', facts: [] },
  ]);
  expect(text).toBe(
    '# More about me, not on the site\n## Availability\n- Open to remote roles.'
  );
});

test('no notes, no heading', () => {
  expect(notesText([{ title: 'Favourites', facts: [] }])).toBe('');
});

test('context names no dictation app', () => {
  const context = buildSiteContext();
  expect(context).not.toContain('Wispr');
  expect(context).toContain('dictate when my hands are tired');
});
