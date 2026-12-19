import { expect, test } from 'bun:test';
import {
  birdSpecks,
  cloudSpecks,
  FLOCK_SIZE,
  growOrder,
  starSpecks,
} from './hero-sky';

test('a cloud is the same every time, and stays inside its canvas', () => {
  const cloud = cloudSpecks(11, 200, 64);
  expect(cloud).toEqual(cloudSpecks(11, 200, 64));
  expect(cloud.length).toBeGreaterThan(150);
  expect(
    cloud.every((s) => s.x >= 0 && s.x <= 200 && s.y >= 0 && s.y <= 64)
  ).toBe(true);
});

test('a cloud is faint at the rim: more dots in the middle than at the ends', () => {
  const cloud = cloudSpecks(11, 200, 64);
  const middle = cloud.filter((s) => s.x > 70 && s.x < 130).length;
  const ends = cloud.filter((s) => s.x < 30 || s.x > 170).length;
  expect(middle).toBeGreaterThan(ends * 2);
});

test('different seeds give different clouds', () => {
  expect(cloudSpecks(11, 200, 64)).not.toEqual(cloudSpecks(12, 200, 64));
});

test('the flock is small and fits its canvas', () => {
  const birds = birdSpecks();
  expect(birds.length).toBeLessThan(80);
  expect(
    birds.every(
      (s) =>
        s.x > 1 &&
        s.x < FLOCK_SIZE.width - 1 &&
        s.y > 1 &&
        s.y < FLOCK_SIZE.height - 1
    )
  ).toBe(true);
});

test('stars are sparse', () => {
  const stars = starSpecks(5, 400, 260);
  expect(stars).toEqual(starSpecks(5, 400, 260));
  expect(stars.length).toBe(40);
  expect(stars.every((s) => s.a > 0 && s.a <= 1)).toBe(true);
});

test('a cloud grows from its base up, keeping every dot', () => {
  const cloud = cloudSpecks(11, 200, 64);
  const ordered = growOrder(cloud, 11);
  expect(ordered).toEqual(growOrder(cloud, 11));
  expect(ordered).toHaveLength(cloud.length);
  expect(new Set(ordered)).toEqual(new Set(cloud));
  const mean = (specks: typeof cloud) =>
    specks.reduce((sum, s) => sum + s.y, 0) / specks.length;
  const third = Math.floor(ordered.length / 3);
  // The first third to appear sits lower (larger y) than the last third.
  expect(mean(ordered.slice(0, third))).toBeGreaterThan(
    mean(ordered.slice(-third)) + 8
  );
});
