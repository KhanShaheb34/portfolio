/**
 * The small sky beside the home title: dotted clouds, a flock of birds, and
 * stars for the dark theme, in the same dots as the footer hills. Pure: each
 * function returns the specks for one little canvas.
 *
 * The numbers are the drawing, so the lint rule for magic numbers is switched
 * off for this file in biome.jsonc.
 */

import { seeded } from './tea-hills';

/** One dot: where it is, how big, and how strongly it shows (0 to 1). */
export type Speck = { x: number; y: number; r: number; a: number };

const GRID = 2.6;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** A cloud: a row of soft puffs on a flat base, thick in the middle, thin at the rim. */
export function cloudSpecks(
  seed: number,
  width: number,
  height: number
): Speck[] {
  const rnd = seeded(seed);
  const base = height * 0.84;
  const count = 4 + Math.floor(rnd() * 2);
  const puffs: { x: number; y: number; rx: number; ry: number }[] = [];
  for (let i = 0; i < count; i += 1) {
    const along = (i + 0.3 + 0.4 * rnd()) / count;
    // Tallest in the middle of the cloud.
    const crown = 1 - 0.55 * Math.abs(2 * along - 1);
    const ry = height * (0.3 + 0.2 * rnd()) * crown;
    puffs.push({
      x: width * (0.17 + 0.66 * along),
      y: base - ry * 0.5,
      rx: width * (0.12 + 0.05 * rnd()),
      ry,
    });
  }
  const specks: Speck[] = [];
  for (let gy = 0; gy < height; gy += GRID) {
    for (let gx = 0; gx < width; gx += GRID) {
      const x = gx + rnd() * GRID;
      const y = gy + rnd() * GRID;
      const chance = rnd();
      const shade = rnd();
      let inside = 0;
      for (const puff of puffs) {
        const dx = (x - puff.x) / puff.rx;
        const dy = (y - puff.y) / puff.ry;
        inside = Math.max(inside, 1 - dx * dx - dy * dy);
      }
      if (inside <= 0 || y > base) {
        continue;
      }
      if (chance >= 0.16 + 0.62 * smooth(Math.min(1, inside * 1.5))) {
        continue;
      }
      specks.push({ x, y, r: 0.8 + shade * 0.5, a: 0.5 + 0.5 * shade });
    }
  }
  return specks;
}

/**
 * The same specks in the order they appear when a cloud grows in: from its
 * flat base upwards, a little ragged, the way the hills grow.
 */
export function growOrder(specks: Speck[], seed: number): Speck[] {
  const rnd = seeded(seed);
  return specks
    .map((speck) => ({ speck, at: -speck.y * 0.7 + rnd() * 12 }))
    .sort((a, b) => a.at - b.at)
    .map((entry) => entry.speck);
}

/** Where each bird of the flock flies, and how big it is: a loose V. */
const FLOCK: [x: number, y: number, size: number][] = [
  [22, 30, 1],
  [42, 22, 0.9],
  [40, 42, 0.86],
  [62, 14, 0.8],
  [60, 52, 0.78],
  [80, 34, 0.7],
];
export const FLOCK_SIZE = { width: 96, height: 64 };
const WING_DOTS = 5;

/** A small flock: each bird is two wings of a few dots, lifted in the middle. */
export function birdSpecks(beat?: number): Speck[] {
  const specks: Speck[] = [];
  for (const [bx, by, size] of FLOCK) {
    const lift = beat === undefined ? 0 : 3 * Math.sin(beat + bx * 0.12);
    for (const side of [-1, 1]) {
      for (let k = side < 0 ? 1 : 0; k < WING_DOTS; k += 1) {
        const u = k / (WING_DOTS - 1);
        specks.push({
          x: bx + side * u * 6.4 * size,
          y:
            by -
            Math.sin(u * Math.PI * 0.8) * 2.8 * size +
            u * (1.4 + lift * u) * size,
          r: 0.8 * size,
          a: 1,
        });
      }
    }
  }
  return specks;
}

/** One star for about every this many square pixels. */
const STAR_AREA = 2600;

/** A sparse field of stars over an area of this size. */
export function starSpecks(
  seed: number,
  width: number,
  height: number
): Speck[] {
  const rnd = seeded(seed);
  const specks: Speck[] = [];
  const count = Math.round((width * height) / STAR_AREA);
  for (let i = 0; i < count; i += 1) {
    const x = rnd() * width;
    const y = rnd() * height;
    const size = rnd();
    const shine = rnd();
    specks.push({
      x,
      y,
      r: size > 0.9 ? 1.4 : 0.55 + size * 0.55,
      a: 0.3 + 0.7 * shine,
    });
  }
  return specks;
}

const TURN = Math.PI * 2;
const MAX_DPR = 2;

/** Draw specks on a canvas of this CSS size, in one colour at this strength. Empty list clears it. */
export function paintSpecks(
  canvas: HTMLCanvasElement,
  size: { width: number; height: number },
  specks: Speck[],
  ink: { rgb: string; strength: number }
): void {
  const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }
  const scene = `${size.width}x${size.height}@${dpr}|${ink.rgb}|${ink.strength}`;
  const before = painted.get(canvas);
  // The same picture with more dots (a cloud growing): only the new ones are
  // drawn, on top and in the same order, so the pixels come out the same.
  const carriesOn =
    before?.scene === scene &&
    before.count > 0 &&
    before.count <= specks.length &&
    before.first === specks.at(0);
  const from = carriesOn ? before.count : 0;
  if (!carriesOn) {
    // Setting the size also wipes the canvas.
    canvas.width = Math.round(size.width * dpr);
    canvas.height = Math.round(size.height * dpr);
  }
  painted.set(canvas, { scene, count: specks.length, first: specks.at(0) });
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = `rgb(${ink.rgb})`;
  for (const speck of specks.slice(from)) {
    ctx.globalAlpha = speck.a * ink.strength;
    ctx.beginPath();
    ctx.arc(speck.x, speck.y, speck.r, 0, TURN);
    ctx.fill();
  }
}

/** What each canvas shows now, so a growing picture can be added to. */
const painted = new WeakMap<
  HTMLCanvasElement,
  { scene: string; count: number; first: Speck | undefined }
>();
