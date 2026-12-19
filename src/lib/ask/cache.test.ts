import { expect, test } from 'bun:test';
import { cacheOn, keyFor } from './cache';
import type { AskReply } from './schema';

const REPLY: AskReply = { answer: 'Yes.', notes: ['A fact'], inScope: true };

function shelf() {
  const kept = new Map<string, unknown>();
  const lifetimes: number[] = [];
  return {
    kept,
    lifetimes,
    get: (key: string) => Promise.resolve(kept.get(key) ?? null),
    set: (key: string, value: unknown, options: { ex: number }) => {
      kept.set(key, value);
      lifetimes.push(options.ex);
      return Promise.resolve('OK');
    },
  };
}

test('the same question in other clothes has the same key', () => {
  const key = keyFor("What's your stack?", 'site');
  expect(keyFor("  what's   your STACK ??  ", 'site')).toBe(key);
  expect(keyFor('What do you teach?', 'site')).not.toBe(key);
});

test('a change to the site forgets every answer', () => {
  expect(keyFor('Hi?', 'site as it was')).not.toBe(keyFor('Hi?', 'site now'));
});

test('the key does not carry the question', () => {
  expect(keyFor('my secret question', 'site')).not.toContain('secret');
});

test('an answer that was kept comes back, for a week', async () => {
  const redis = shelf();
  const cache = cacheOn(redis, 'site');
  expect(await cache.get('Hi?')).toBeNull();
  await cache.set('Hi?', REPLY);
  expect(await cache.get('hi')).toEqual(REPLY);
  expect(redis.lifetimes).toEqual([604_800]);
});

test('something in the store that is not a reply is not an answer', async () => {
  const redis = shelf();
  redis.kept.set(keyFor('Hi?', 'site'), { answer: 5 });
  expect(await cacheOn(redis, 'site').get('Hi?')).toBeNull();
});

test('a refusal is kept for an hour only, in case it was a wrong call', async () => {
  const redis = shelf();
  await cacheOn(redis, 'site').set('Hi?', {
    answer: 'x',
    notes: [],
    inScope: false,
  });
  expect(redis.lifetimes).toEqual([3600]);
});
