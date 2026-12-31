import { expect, test } from 'bun:test';
import { judge, store, type Windows } from './limit';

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

test('a count that timed out is a refusal, not a pass', async () => {
  const slow = {
    limit: () => Promise.resolve({ success: true, reason: 'timeout' }),
  };
  const fine = { limit: () => Promise.resolve({ success: true }) };
  for (const stuck of ['minute', 'day', 'site'] as const) {
    const all = { minute: fine, day: fine, site: fine, [stuck]: slow };
    expect(await judge('1.2.3.4', all)).toEqual({ ok: false, reason: 'off' });
  }
});

test('the store is opened once and reused', () => {
  process.env.UPSTASH_REDIS_REST_URL = 'https://store.test';
  process.env.UPSTASH_REDIS_REST_TOKEN = 'made-up';
  const first = store();
  expect(first).not.toBeNull();
  expect(store()).toBe(first);
});
