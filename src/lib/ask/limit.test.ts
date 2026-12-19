import { expect, test } from 'bun:test';
import { judge, type Windows } from './limit';

function windows(full: Partial<Record<keyof Windows, boolean>>) {
  const asked: string[] = [];
  const gate = (name: keyof Windows) => ({
    limit: (key: string) => {
      asked.push(`${name}:${key}`);
      return Promise.resolve({ success: !full[name] });
    },
  });
  return {
    asked,
    all: { minute: gate('minute'), day: gate('day'), site: gate('site') },
  };
}

test('a question inside every limit goes through', async () => {
  const { all, asked } = windows({});
  expect(await judge('1.2.3.4', all)).toEqual({ ok: true });
  expect(asked).toEqual(['minute:1.2.3.4', 'day:1.2.3.4', 'site:all']);
});

test('one address over its minute or its day is turned away', async () => {
  expect(await judge('1.2.3.4', windows({ minute: true }).all)).toEqual({
    ok: false,
    reason: 'ip',
  });
  expect(await judge('1.2.3.4', windows({ day: true }).all)).toEqual({
    ok: false,
    reason: 'ip',
  });
});

test('an address that is turned away does not use up the site allowance', async () => {
  const { all, asked } = windows({ minute: true });
  await judge('1.2.3.4', all);
  expect(asked).toEqual(['minute:1.2.3.4']);
});

test('the whole site has a daily allowance', async () => {
  expect(await judge('1.2.3.4', windows({ site: true }).all)).toEqual({
    ok: false,
    reason: 'global',
  });
});
