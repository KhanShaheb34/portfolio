import { expect, test } from 'bun:test';
import { arcAt } from './sky';
import {
  fromStored,
  lookFor,
  nextTime,
  skyMinuteFor,
  TIMES,
  timeAt,
} from './time-of-day';

const at = (hours: number, minutes = 0) => hours * 60 + minutes;

test('the clock picks the time of day', () => {
  expect(timeAt(at(5))).toBe('morning');
  expect(timeAt(at(9, 59))).toBe('morning');
  expect(timeAt(at(10))).toBe('day');
  expect(timeAt(at(15, 59))).toBe('day');
  expect(timeAt(at(16))).toBe('evening');
  expect(timeAt(at(18, 59))).toBe('evening');
  expect(timeAt(at(19))).toBe('night');
  expect(timeAt(at(0))).toBe('night');
  expect(timeAt(at(4, 59))).toBe('night');
});

test('the button goes morning, day, evening, night and round again', () => {
  expect(TIMES).toEqual(['morning', 'day', 'evening', 'night']);
  expect(nextTime('morning')).toBe('day');
  expect(nextTime('day')).toBe('evening');
  expect(nextTime('evening')).toBe('night');
  expect(nextTime('night')).toBe('morning');
});

test('a stored choice is read back; the old light and dark values still count', () => {
  for (const time of TIMES) {
    expect(fromStored(time)).toBe(time);
  }
  expect(fromStored('light')).toBe('day');
  expect(fromStored('dark')).toBe('night');
  expect(fromStored(null)).toBeNull();
  expect(fromStored('')).toBeNull();
  expect(fromStored('noon')).toBeNull();
});

test('a stored word that only names something every object inherits is no choice', () => {
  for (const word of [
    'constructor',
    'toString',
    '__proto__',
    'hasOwnProperty',
  ]) {
    expect(fromStored(word)).toBeNull();
  }
});

test('the sky keeps the real minute while the clock agrees with the chosen time', () => {
  expect(skyMinuteFor('morning', at(8, 12))).toBe(at(8, 12));
  expect(skyMinuteFor('day', at(13, 40))).toBe(at(13, 40));
  expect(skyMinuteFor('evening', at(17, 5))).toBe(at(17, 5));
  expect(skyMinuteFor('night', at(2))).toBe(at(2));
});

test('a chosen time the clock disagrees with gets a minute from inside that time', () => {
  for (const time of TIMES) {
    for (const clock of [at(1), at(7), at(12), at(17), at(22)]) {
      expect(timeAt(skyMinuteFor(time, clock))).toBe(time);
    }
  }
});

test('the stand-in minutes look like their time: sun low early and late, high by day', () => {
  const morning = arcAt(skyMinuteFor('morning', at(22)), false);
  const day = arcAt(skyMinuteFor('day', at(22)), false);
  const evening = arcAt(skyMinuteFor('evening', at(22)), false);
  expect(morning.x).toBeLessThan(day.x);
  expect(day.x).toBeLessThan(evening.x);
  expect(day.lift).toBeGreaterThan(0.9);
  expect(morning.lift).toBeLessThan(0.6);
  expect(evening.lift).toBeLessThan(0.6);
});

test('a stored choice wins, then a dark system, then the clock', () => {
  expect(lookFor('morning', true, at(22))).toBe('morning');
  expect(lookFor(null, true, at(12))).toBe('night');
  expect(lookFor(null, false, at(12))).toBe('day');
  expect(lookFor(null, false, at(22))).toBe('night');
});
