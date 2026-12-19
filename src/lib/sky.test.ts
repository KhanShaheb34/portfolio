import { expect, test } from 'bun:test';
import { arcAt, minutesOf, paletteAt, skyAt } from './sky';

const at = (hours: number, minutes = 0) => hours * 60 + minutes;
const warmth = (rgb: readonly number[]) => (rgb[0] ?? 0) - (rgb[2] ?? 0);

test('minutesOf reads the local clock of the date it is given', () => {
  expect(minutesOf(new Date(2026, 5, 1, 0, 0))).toBe(0);
  expect(minutesOf(new Date(2026, 5, 1, 13, 45))).toBe(825);
  expect(minutesOf(new Date(2026, 5, 1, 23, 59))).toBe(1439);
});

test('the sun is low at sunrise and sunset and highest at midday', () => {
  expect(arcAt(at(6), false).lift).toBeCloseTo(0, 5);
  expect(arcAt(at(12), false).lift).toBeCloseTo(1, 5);
  expect(arcAt(at(18), false).lift).toBeCloseTo(0, 5);
  expect(arcAt(at(9), false).lift).toBeGreaterThan(arcAt(at(7), false).lift);
  expect(arcAt(at(15), false).lift).toBeGreaterThan(arcAt(at(17), false).lift);
});

test('the sun crosses from left to right through the day', () => {
  const xs = [6, 8, 10, 12, 14, 16, 18].map((h) => arcAt(at(h), false).x);
  expect(xs).toEqual([...xs].sort((a, b) => a - b));
  expect(xs.at(0)).toBeCloseTo(0.14, 5);
  expect(arcAt(at(12), false).x).toBeCloseTo(0.5, 5);
  expect(xs.at(-1)).toBeCloseTo(0.86, 5);
});

test('at night the sun stays where it set or where it will rise', () => {
  expect(arcAt(at(22), false)).toEqual(arcAt(at(18), false));
  expect(arcAt(at(3), false)).toEqual(arcAt(at(6), false));
});

test('the moon rises at dusk, is highest at midnight, and comes round again by day', () => {
  expect(arcAt(at(18), true).lift).toBeCloseTo(0, 5);
  expect(arcAt(at(0), true).lift).toBeCloseTo(1, 5);
  expect(arcAt(at(21), true).x).toBeLessThan(arcAt(at(3), true).x);
  expect(arcAt(at(12), true).lift).toBeCloseTo(1, 5);
});

test('every position stays inside the picture, whatever the minute', () => {
  for (let m = 0; m < 1440; m += 7) {
    for (const dark of [false, true]) {
      const { x, lift } = arcAt(m, dark);
      expect(x).toBeGreaterThanOrEqual(0.14);
      expect(x).toBeLessThanOrEqual(0.86);
      expect(lift).toBeGreaterThanOrEqual(0);
      expect(lift).toBeLessThanOrEqual(1);
    }
  }
});

test('minutes outside a day wrap round', () => {
  expect(arcAt(at(36), false)).toEqual(arcAt(at(12), false));
  expect(paletteAt(-60, false)).toEqual(paletteAt(at(23), false));
});

test('midday is the brightest light of the day and carries no tint', () => {
  const noon = paletteAt(at(12), false);
  expect(noon.amount).toBe(0);
  for (const h of [0, 6, 9, 15, 18, 21]) {
    expect(noon.light).toBeGreaterThan(paletteAt(at(h), false).light);
  }
});

test('sunrise and sunset are warm, the night is cool', () => {
  const dawn = paletteAt(at(6), false);
  const dusk = paletteAt(at(18), false);
  const night = paletteAt(at(23), false);
  expect(warmth(dawn.tint)).toBeGreaterThan(40);
  expect(warmth(dusk.tint)).toBeGreaterThan(40);
  expect(warmth(night.tint)).toBeLessThan(0);
  expect(dusk.amount).toBeGreaterThan(paletteAt(at(14), false).amount);
});

test('mid-afternoon is the picture as it was first painted', () => {
  expect(paletteAt(at(15, 30), false)).toEqual({
    tint: [255, 255, 255],
    amount: 0,
    light: 1,
    lit: [182, 204, 122],
    sky: [166, 188, 204],
    glow: [248, 190, 152],
    body: [238, 129, 85],
    halo: 0.42,
  });
});

test('the palette moves smoothly: no jump between neighbouring minutes', () => {
  for (const dark of [false, true]) {
    for (let m = 0; m < 1440; m += 1) {
      const a = paletteAt(m, dark);
      const b = paletteAt(m + 1, dark);
      expect(Math.abs(a.light - b.light)).toBeLessThan(0.01);
      expect(Math.abs(a.amount - b.amount)).toBeLessThan(0.01);
      for (const key of ['tint', 'lit', 'sky', 'glow', 'body'] as const) {
        for (const i of [0, 1, 2]) {
          expect(Math.abs((a[key][i] ?? 0) - (b[key][i] ?? 0))).toBeLessThan(3);
        }
      }
    }
  }
});

test('the sun is always peach: deeper when low, lighter when high', () => {
  for (let m = 0; m < 1440; m += 30) {
    const [r, g, b] = paletteAt(m, false).body;
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
  }
  expect(paletteAt(at(12), false).body[1]).toBeGreaterThan(
    paletteAt(at(18), false).body[1]
  );
});

test('the dark theme is a night picture at every hour, with a pale moon', () => {
  for (let m = 0; m < 1440; m += 30) {
    const night = paletteAt(m, true);
    expect(night.light).toBeLessThan(0.8);
    expect(warmth(night.tint)).toBeLessThan(0);
    // Ink, not peach: the three channels sit close together.
    const [r, g, b] = night.body;
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(16);
  }
  expect(paletteAt(at(0), true).light).toBeLessThan(
    paletteAt(at(18), true).light
  );
});

test('skyAt puts it together: sun by day theme, moon and stars by dark theme', () => {
  const day = skyAt(at(9), false);
  expect(day.body).toBe('sun');
  expect(day.stars).toBe(false);
  expect(day.x).toBe(arcAt(at(9), false).x);
  expect(day.palette).toEqual(paletteAt(at(9), false));
  const night = skyAt(at(9), true);
  expect(night.body).toBe('moon');
  expect(night.stars).toBe(true);
});
