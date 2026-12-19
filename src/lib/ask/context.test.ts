import { expect, test } from 'bun:test';
import { buildSiteContext } from './context';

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

test('context leaves out what only the page needs', () => {
  const context = buildSiteContext();
  // Timings, image paths and internal flags are not facts about the person.
  expect(context).not.toContain('silentDuration');
  expect(context).not.toContain('.webp');
  expect(context).not.toContain('[object Object]');
  expect(context).not.toContain('undefined');
});
