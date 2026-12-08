import { expect, test } from 'bun:test';
import { hillDots } from './tea-hills';

const PAGE: [number, number, number] = [251, 251, 250];
const COLOR = /^rgb\(\d{1,3},\d{1,3},\d{1,3}\)$/;

test('the picture is the same every time', () => {
  expect(hillDots(600, 280, PAGE)).toEqual(hillDots(600, 280, PAGE));
});

test('about fifty thousand dots at full width', () => {
  // Checked against the function on the Footer board: 50,048 at 1440 by 389.
  expect(hillDots(1440, 389, PAGE)).toHaveLength(50_048);
});

test('dots come in the order they appear, inside the canvas', () => {
  const dots = hillDots(390, 280, PAGE);
  const ordered = dots.every(
    (dot, i) => i === 0 || (dots.at(i - 1)?.at ?? 0) <= dot.at
  );
  expect(ordered).toBe(true);
  expect(
    dots.every((d) => d.x >= 0 && d.x <= 392.5 && d.y >= 0 && d.y <= 282.5)
  ).toBe(true);
  expect(dots.every((d) => COLOR.test(d.color))).toBe(true);
});

test('the page colour changes the haze', () => {
  const light = hillDots(390, 280, PAGE).map((d) => d.color);
  const dark = hillDots(390, 280, [22, 21, 20]).map((d) => d.color);
  expect(dark).not.toEqual(light);
});
