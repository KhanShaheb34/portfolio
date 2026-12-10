import { expect, test } from 'bun:test';
import { handOver, moveTo, type State } from './useAudioClock';

test('when the voice fails, the timer carries on from where the voice was', () => {
  // Listen was pressed at 100 s on the clock; the voice took 8 s to load and
  // has reached 30 s when it fails, 38 s after the press.
  const state = {
    base: 0,
    startedAt: 100,
    failed: false,
    lastPosition: 30,
    movedAt: 138,
  };
  handOver(state, 30, 138);
  expect(state.failed).toBe(true);
  // Where the timer says the voice is, now and two seconds on.
  expect(state.base + 138 - state.startedAt).toBe(30);
  expect(state.base + 140 - state.startedAt).toBe(32);
});

test('a second failure does not move the timer', () => {
  const state = {
    base: 30,
    startedAt: 138,
    failed: true,
    lastPosition: 30,
    movedAt: 138,
  };
  handOver(state, 0, 150);
  expect(state.base + 150 - state.startedAt).toBe(42);
});

test('moving along the recording keeps the timer and the stall check in step', () => {
  const s: State = {
    base: 10,
    startedAt: 100,
    failed: false,
    lastPosition: 12,
    movedAt: 101,
  };
  expect(moveTo(s, 45, 86.2, 200)).toBe(45);
  expect(s).toEqual({
    base: 45,
    startedAt: 200,
    failed: false,
    lastPosition: 45,
    movedAt: 200,
  });
  // Never before the start or past the end.
  expect(moveTo(s, -5, 86.2, 201)).toBe(0);
  expect(moveTo(s, 500, 86.2, 202)).toBe(86.2);
});
