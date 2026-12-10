import { expect, test } from 'bun:test';
import { hash } from 'bun';
import { skyAt } from './sky';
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

/** Everything the canvas draws for a dot, without the bookkeeping. */
const print = (dots: ReturnType<typeof hillDots>) =>
  hash(
    JSON.stringify(dots.map((d) => [d.x, d.y, d.r, d.color, d.at]))
  ).toString(16);

test('without a sky the picture is dot for dot the one from the board', () => {
  // Fingerprints taken before the sky was added.
  expect(print(hillDots(600, 280, PAGE))).toBe('f2557daee2a571b6');
  expect(print(hillDots(1440, 389, [22, 21, 20]))).toBe('241574c594b4c02b');
});

const place = (dots: ReturnType<typeof hillDots>) =>
  dots
    .filter((d) => d.kind === 'land' || d.kind === 'tree')
    .map((d) => [d.x, d.y, d.r])
    .sort((a, b) => (a[1] ?? 0) - (b[1] ?? 0) || (a[0] ?? 0) - (b[0] ?? 0));

test('the hour moves the sun and the colours, never a hill or a tree', () => {
  const board = place(hillDots(900, 300, PAGE));
  for (const minutes of [0, 6 * 60, 9 * 60 + 17, 12 * 60, 18 * 60, 22 * 60]) {
    for (const dark of [false, true]) {
      expect(place(hillDots(900, 300, PAGE, skyAt(minutes, dark)))).toEqual(
        board
      );
    }
  }
});

test('the hour changes the colours of the hills', () => {
  const colors = (minutes: number) =>
    hillDots(390, 280, PAGE, skyAt(minutes, false))
      .filter((d) => d.kind === 'land')
      .map((d) => d.color);
  expect(colors(6 * 60)).not.toEqual(colors(12 * 60));
  expect(colors(12 * 60)).not.toEqual(colors(18 * 60));
});

test('the sun sits higher on the canvas at midday than at sunset', () => {
  const sunY = (minutes: number) => {
    const sun = hillDots(1440, 389, PAGE, skyAt(minutes, false)).filter(
      (d) => d.kind === 'sun'
    );
    return sun.reduce((sum, d) => sum + d.y, 0) / sun.length;
  };
  expect(sunY(12 * 60)).toBeLessThan(sunY(17 * 60 + 30) - 20);
});

test('the whole sun fits on the canvas at midday, at every width', () => {
  for (const [width, height] of [
    [390, 280],
    [1040, 281],
    [1200, 324],
    [1440, 389],
    [1920, 400],
  ] as const) {
    const sun = hillDots(width, height, PAGE, skyAt(12 * 60, false)).filter(
      (d) => d.kind === 'sun'
    );
    // The disc is 30 scene units in radius; its centre has to clear the top by that much.
    const scale = Math.max(0.62, Math.min(1, width / 1200));
    const centre = sun.reduce((sum, d) => sum + d.y, 0) / sun.length;
    expect(centre).toBeGreaterThan(30 * scale);
  }
});

test('stars come out only in the dark theme, and only in the sky', () => {
  expect(
    hillDots(1440, 389, PAGE, skyAt(0, false)).some((d) => d.kind === 'star')
  ).toBe(false);
  const night = hillDots(1440, 389, [22, 21, 20], skyAt(0, true));
  const stars = night.filter((d) => d.kind === 'star');
  expect(stars.length).toBeGreaterThan(30);
  expect(stars.length).toBeLessThan(160);
  // The far ridge never rises above scene height 120, which is 269 px from
  // the bottom of a full-width canvas.
  expect(stars.every((d) => d.y < 389 - 200)).toBe(true);
});

/** How bright a dot is, 0 to 255, from its "rgb(r,g,b)" colour. */
const brightness = (color: string) => {
  const [r = 0, g = 0, b = 0] = (color.match(/\d+/g) ?? []).map(Number);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Mean brightness of the darkest and the brightest tenth of these dots. */
const ends = (dots: { color: string }[]) => {
  const values = dots.map((d) => brightness(d.color)).sort((a, b) => a - b);
  const tenth = Math.floor(values.length / 10);
  const mean = (part: number[]) =>
    part.reduce((sum, v) => sum + v, 0) / part.length;
  return {
    dark: mean(values.slice(0, tenth)),
    lit: mean(values.slice(-tenth)),
  };
};

test('at night the moon picks out the trees and the ridges', () => {
  const night = hillDots(1440, 389, [22, 21, 20], skyAt(0, true));
  const trees = ends(night.filter((d) => d.kind === 'tree'));
  // Without moonlight the lit side of a crown reached 68: lost against hills
  // whose bright rows reach 111. The dark side stays dark, so it keeps a shape.
  expect(trees.lit).toBeGreaterThan(95);
  expect(trees.dark).toBeLessThan(30);
  const land = ends(night.filter((d) => d.kind === 'land'));
  expect(land.lit).toBeGreaterThan(118);
  // Still a night picture: nothing like the 227 of midday.
  expect(land.lit).toBeLessThan(150);
});

test('by day there is no moonlight', () => {
  const noon = hillDots(1440, 389, PAGE, skyAt(12 * 60, false));
  expect(Math.round(ends(noon.filter((d) => d.kind === 'tree')).lit)).toBe(150);
  expect(Math.round(ends(noon.filter((d) => d.kind === 'land')).lit)).toBe(227);
});
