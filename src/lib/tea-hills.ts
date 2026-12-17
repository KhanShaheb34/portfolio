/**
 * The footer picture: tea hills near Sylhet with a low sun, painted in about
 * fifty thousand dots that grow up from the bottom edge.
 *
 * Lifted from the Footer board in the design canvas. The numbers below are the
 * painting itself (ridge heights, colours, densities), so they stay inline, and
 * the lint rules for magic numbers, bitwise operators and function complexity
 * are switched off for this one file in biome.jsonc.
 *
 * The sky was added later (see sky.ts): by the visitor's clock the sun or the
 * moon moves along an arc and the light on the hills changes. It never moves a
 * hill or a tree. Without a sky the picture is the board's, dot for dot.
 */

import { AFTERNOON, type Palette, type RGB, type Sky } from './sky';

type Kind = 'land' | 'sky' | 'sun' | 'tree' | 'star';

/** One dot: where it is, how big, what colour, when it appears (0 to 1), and what it shows. */
type Dot = {
  x: number;
  y: number;
  r: number;
  color: string;
  at: number;
  kind: Kind;
};

type Layer = {
  /** Ridge height and wave amplitude, in scene units. */
  y: number;
  a: number;
  /** Wavelength and phase of the ridge line. */
  w: number;
  p: number;
  c: RGB;
  /** Haze: how far the layer fades into the page colour. */
  hz: number;
  /** Spacing of the tea rows; 0 for the far hills, which have none. */
  row: number;
  /** Dot density. */
  d: number;
};

type Tree = {
  x: number;
  l: number;
  base: number;
  top: number;
  sc: number;
  blobs: [number, number, number][];
};

/** What the scene holds at one point: its colour, dot density, and kind. */
type Sample = { color: RGB; density: number; kind: Kind; layer?: number };

const SEED = 20_261_208;
const TURN = 6.2832;
const SCENE_HEIGHT = 390;
const GRID = 2.5;
const GROW_MS = 2800;
const DISC_START = 0.78;
/** Work the picture out once the footer is within a screen of the window. */
const NEAR_MARGIN = '100% 0px';
const IN_VIEW = 0.3;
/** A resize is acted on once the size has stopped changing for this long. */
const RESIZE_SETTLE_MS = 150;
const NO_OBSERVER_DELAY_MS = 1800;
const MAX_DPR = 2;
/** Past 1, so the last dots are certainly drawn. */
const ALL = 2;
/** The light page colour, which the haze fades into. */
export const PAGE_LIGHT: RGB = [251, 251, 250];
const HEX = /^#([0-9a-f]{6})$/i;

const LAYERS: Layer[] = [
  {
    y: 152,
    a: 13,
    w: 980,
    p: 0.4,
    c: [150, 174, 194],
    hz: 0.34,
    row: 0,
    d: 0.78,
  },
  {
    y: 180,
    a: 19,
    w: 700,
    p: 2.6,
    c: [122, 160, 146],
    hz: 0.26,
    row: 0,
    d: 0.84,
  },
  {
    y: 216,
    a: 23,
    w: 560,
    p: 4.4,
    c: [92, 140, 96],
    hz: 0.16,
    row: 6.5,
    d: 0.9,
  },
  {
    y: 264,
    a: 27,
    w: 460,
    p: 1.1,
    c: [70, 124, 78],
    hz: 0.07,
    row: 9.5,
    d: 0.96,
  },
  { y: 328, a: 21, w: 380, p: 3.3, c: [52, 106, 66], hz: 0, row: 14, d: 1 },
];
const FRONT = LAYERS.length - 1;

// The opening looks farther down the slopes. A separate foreground overlaps
// the bottom of the footer picture, leaving room to slide past it.
const TERRACES: Layer[] = [
  { y: -56, a: 15, w: 510, p: 2, c: [65, 116, 71], hz: 0.06, row: 13, d: 1 },
  { y: 12, a: 25, w: 630, p: 4, c: [57, 106, 68], hz: 0.03, row: 16, d: 1 },
  { y: 94, a: 32, w: 580, p: 0, c: [48, 96, 61], hz: 0, row: 19, d: 1 },
  { y: 190, a: 39, w: 760, p: 3, c: [45, 88, 58], hz: 0, row: 24, d: 1 },
  { y: 310, a: 48, w: 890, p: 5, c: [37, 80, 53], hz: 0, row: 27, d: 1 },
];
const NEAR = FRONT + 1;
const CLOSEST = FRONT + TERRACES.length;
const OVERLAP = 170;
const sceneScale = (width: number) => clamp(width / 1200, 0.62, 1);

const TRUNK: RGB = [58, 50, 42];
const CROWN: RGB = [28, 62, 44];
const CROWN_LIT: RGB = [96, 140, 82];
/** Where the board put the sun: used when no sky is given. */
const BOARD_SUN_X = 0.76;
const BOARD_SUN_Y = 100;
const SUN_R = 30;
/** The highest the sun climbs, and the room kept above it on a short canvas. */
const ARC_TOP = 46;
const ARC_HEADROOM = 5;
/** At lift 0 the sun or moon sits this far above the far ridge line: a little over half shows. */
const ARC_REST = 8;
/** The dark side of the crescent moon: a second disc, offset, barely dotted. */
const MOON_SHADE = { dx: 0.44, dy: -0.2, r: 0.9, density: 0.07 };
const STAR_SEED = 7_120_826;
/** One star is tried for about every this many square pixels of canvas. */
const STAR_AREA = 1300;

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const smooth = (t: number) => t * t * (3 - 2 * t);

/** A colour under this hour's light. In the afternoon palette it comes back unchanged. */
const toned = (c: RGB, light: Palette): RGB => {
  const [r, g, b] = mix(c, light.tint, light.amount);
  return [r * light.light, g * light.light, b * light.light];
};

/**
 * Moonlight, 0 to 1: nothing by day, strongest in the deepest night. In the
 * dark the picture loses its depth, so the moon picks out the edges that the
 * sun leaves alone: the top of each ridge and the lit side of each tree.
 */
const moonlight = (light: Palette) => clamp((0.78 - light.light) / 0.2, 0, 1);

function layerAt(index: number): Layer {
  const layer = LAYERS.at(index) ?? TERRACES.at(index - NEAR);
  if (!layer) {
    throw new Error(`No hill layer ${index}`);
  }
  return layer;
}

/** Height of a layer's ridge line at x. */
function ridge(index: number, x: number): number {
  const l = layerAt(index);
  const u = (x / l.w) * TURN;
  return (
    l.y +
    l.a *
      (Math.sin(u + l.p) +
        0.42 * Math.sin(u * 2.3 + l.p * 1.7) +
        0.12 * Math.sin(u * 4.7 + l.p * 0.6))
  );
}

/** A small seeded generator (mulberry32), so the picture is the same every time. */
export function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d_2b_79_f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function plantTrees(
  rnd: () => number,
  sceneWidth: number,
  near = false
): Tree[] {
  const trees: Tree[] = [];
  let x = 40 + rnd() * 90;
  while (x < sceneWidth - 20) {
    const pick = rnd();
    let l = 2;
    let sc = 0.5;
    if (pick < 0.5) {
      l = 4;
      sc = 1;
    } else if (pick < 0.82) {
      l = 3;
      sc = 0.72;
    }
    if (near) {
      l = NEAR + Math.floor(pick * 4);
      sc = 1 + (l - NEAR) * 0.23;
    }
    const room =
      l < FRONT ? Math.max(0, ridge(l + 1, x) - ridge(l, x) - 10) : 30;
    const base = ridge(l, x) + 4 + rnd() * Math.min(room, 26);
    const height = (50 + rnd() * 30) * sc;
    const count = 4 + Math.floor(rnd() * 3);
    const blobs: Tree['blobs'] = [];
    for (let b = 0; b < count; b += 1) {
      const bx = (rnd() - 0.5) * 40 * sc;
      const by = (rnd() - 0.5) * 13 * sc;
      const br = (10 + rnd() * 7) * sc;
      blobs.push([bx, by, br]);
    }
    trees.push({ x, l, base, top: base - height, sc, blobs });
    x += (70 + rnd() * 170) * (near ? 1.45 : 1);
  }
  // Nearest hills first, so the search below can stop early.
  return trees.sort((a, b) => b.l - a.l);
}

/** The trees, the page colour their haze fades into, and the hour's light. */
type Air = { bg: RGB; light: Palette };
type Forest = Air & { trees: Tree[] };

/** The sun or moon in scene units. */
type Disc = { moon: boolean; x: number; y: number };

/** The tree covering this point, if any: crown or trunk colour. */
function treeAt(
  forest: Forest,
  layer: number,
  x: number,
  y: number
): Sample | null {
  const { trees, bg, light } = forest;
  for (const tree of trees) {
    if (tree.l < layer) {
      break;
    }
    const dx = x - tree.x;
    if (
      Math.abs(dx) > 40 * Math.max(1, tree.sc) ||
      y < tree.top - 26 * Math.max(1, tree.sc) ||
      y > tree.base
    ) {
      continue;
    }
    const haze = layerAt(tree.l).hz * 0.8;
    for (const [ox, oy, radius] of tree.blobs) {
      const bx = dx - ox;
      const by = y - tree.top - oy;
      if ((bx * bx + by * by) / (radius * radius) < 1) {
        const lit = clamp(0.5 + (bx - by) / (radius * 1.6), 0, 1);
        const crown = toned(mix(CROWN, CROWN_LIT, lit), light);
        const rim = moonlight(light) * 0.55 * lit * lit;
        return {
          color: mix(mix(crown, light.lit, rim), bg, haze),
          density: 0.97,
          kind: 'tree',
          layer: tree.l,
        };
      }
    }
    const half = 1.3 * tree.sc + 0.5;
    if (dx > -half && dx < half && y > tree.top) {
      return {
        color: mix(toned(TRUNK, light), bg, haze),
        density: 0.97,
        kind: 'tree',
        layer: tree.l,
      };
    }
  }
  return null;
}

/** Sky: the sun or moon, its glow, and a little haze above the far ridge. */
function skyAt(x: number, y: number, disc: Disc, air: Air): Sample {
  const { bg, light } = air;
  const sx = x - disc.x;
  const sy = y - disc.y;
  const distance = Math.sqrt(sx * sx + sy * sy);
  if (distance < SUN_R) {
    if (disc.moon) {
      const mx = sx - MOON_SHADE.dx * SUN_R;
      const my = sy - MOON_SHADE.dy * SUN_R;
      if (Math.sqrt(mx * mx + my * my) < MOON_SHADE.r * SUN_R) {
        return {
          color: mix(light.body, bg, 0.5),
          density: MOON_SHADE.density,
          kind: 'sun',
        };
      }
    }
    return { color: light.body, density: 0.97, kind: 'sun' };
  }
  const above = ridge(0, x) - y;
  const near = Math.max(0, 1 - Math.abs(sx) / 260);
  const haze = 0.6 * Math.exp(-above / 15);
  const glow =
    distance < SUN_R + 30 ? light.halo * (1 - (distance - SUN_R) / 30) : 0;
  if (glow > haze) {
    return { color: light.glow, density: glow, kind: 'sun' };
  }
  return {
    color: mix(mix(light.sky, light.glow, near), bg, 0.3),
    density: haze,
    kind: 'sky',
  };
}

/** A hillside: tea rows, light from the slope, mist in the valleys. */
function hillAt(layer: number, x: number, y: number, air: Air): Sample {
  const { bg, light } = air;
  const l = layerAt(layer);
  const top = ridge(layer, x);
  const last = layer > FRONT ? CLOSEST : FRONT;
  const bottom = layer < last ? ridge(layer + 1, x) : SCENE_HEIGHT;
  const depth = clamp((y - top) / Math.max(14, bottom - top), 0, 1);
  const slope = (ridge(layer, x + 3) - ridge(layer, x - 3)) / 6;
  const slopeLight = clamp(0.5 + slope * 1.5, 0, 1);
  let c: RGB = toned(l.c, light);
  if (l.row) {
    let phase = (y - top) / l.row;
    if (layer >= FRONT) {
      phase += 0.12 * Math.sin(x / 7 + Math.floor(phase) * 2.1);
    }
    const stripe = smooth(0.5 + 0.5 * Math.sin(phase * TURN - 1.4));
    const shade: RGB = [c[0] * 0.5, c[1] * 0.58, c[2] * 0.66];
    c = mix(mix(c, shade, 0.9), mix(c, light.lit, 0.5), stripe);
  }
  const brightness = 0.8 + 0.36 * slopeLight - 0.1 * depth;
  c = [c[0] * brightness, c[1] * brightness, c[2] * brightness];
  const moon = moonlight(light);
  if (y - top < 2.4 + 2 * moon) {
    const edge = layer >= 2 ? 0.35 * slopeLight : 0.12;
    c = mix(c, light.lit, Math.min(0.9, edge + 0.5 * moon));
  }
  let mist = 0;
  if (layer < last) {
    const m = (depth - 0.45) / 0.55;
    mist = m > 0 ? smooth(m) * 0.62 : 0;
  }
  return {
    color: mix(c, bg, Math.min(0.92, l.hz + mist)),
    density: l.d * (1 - 0.5 * mist),
    kind: 'land',
  };
}

const channel = (value: number) => clamp(Math.trunc(value), 0, 255);

/** Where the sun or moon goes for this sky, in scene units. */
function discFor(sky: Sky | undefined, sceneWidth: number, top: number): Disc {
  if (!sky) {
    return { moon: false, x: sceneWidth * BOARD_SUN_X, y: BOARD_SUN_Y };
  }
  const x = sceneWidth * sky.x;
  const rest = ridge(0, x) - ARC_REST;
  // A short canvas cuts the sky off, so the arc tops out lower there.
  const peak = Math.min(rest, Math.max(ARC_TOP, top + SUN_R + ARC_HEADROOM));
  return { moon: sky.body === 'moon', x, y: rest - sky.lift * (rest - peak) };
}

/**
 * A sparse field of stars above the far ridge. They come from their own
 * generator, so adding them never shifts a dot of the hills.
 */
function starDots(
  frame: { width: number; height: number; scale: number },
  bg: RGB,
  open: (x: number, y: number) => number
): Dot[] {
  const { width, height, scale } = frame;
  const rnd = seeded(STAR_SEED);
  const stars: Dot[] = [];
  const tries = Math.round((width * height) / STAR_AREA);
  for (let i = 0; i < tries; i += 1) {
    const px = rnd() * width;
    const py = rnd() * height;
    const shine = rnd();
    const size = rnd();
    const when = rnd();
    // 0 where a hill, a tree or the moon is; up to 1 in clear sky.
    const clear = open(px / scale, SCENE_HEIGHT - (height - py) / scale);
    if (clear <= 0 || shine > 0.62) {
      continue;
    }
    const [red, green, blue] = mix(bg, [236, 234, 230], (0.3 + shine) * clear);
    stars.push({
      x: px,
      y: py,
      r: size > 0.9 ? 1.5 : 0.6 + size * 0.6,
      color: `rgb(${channel(red)},${channel(green)},${channel(blue)})`,
      at: 0.8 + when * 0.2,
      kind: 'star',
    });
  }
  return stars;
}

/**
 * Every dot of the picture for a canvas of this size, in the order they appear.
 * `sky` sets the hour; leave it out for the picture as the board has it.
 */
export function hillDots(
  width: number,
  height: number,
  bg: RGB,
  sky?: Sky
): Dot[] {
  return landscapeDots({ width, height }, bg, sky);
}

function landscapeDots(
  { width, height }: { width: number; height: number },
  bg: RGB,
  sky: Sky | undefined,
  split?: { near: boolean; bands: Dot[][] }
): Dot[] {
  const near = split?.near ?? false;
  const rnd = seeded(near ? SEED + 1 : SEED);
  const scale = sceneScale(width);
  const sceneWidth = width / scale;
  const light = sky?.palette ?? AFTERNOON;
  const forest: Forest = {
    trees: plantTrees(rnd, sceneWidth, near),
    bg,
    light,
  };
  const disc = discFor(sky, sceneWidth, SCENE_HEIGHT - height / scale);

  const first = near ? NEAR : 0;
  const last = near ? CLOSEST : FRONT;
  const dots: Dot[] = [];
  for (let gy = 0; gy < height; gy += GRID) {
    for (let gx = 0; gx < width; gx += GRID) {
      const px = gx + rnd() * GRID;
      const py = gy + rnd() * GRID;
      const r1 = rnd();
      const r2 = rnd();
      const r3 = rnd();
      const r4 = rnd();
      const y = near
        ? (py - OVERLAP) / scale
        : SCENE_HEIGHT - (height - py) / scale;
      const x = px / scale;
      const add = (sample: Sample, band: number) => {
        if (r1 >= sample.density) {
          return;
        }
        const target = split?.bands.at(band) ?? dots;
        const fleck = r2 > 0.93 && sample.kind !== 'sun' ? 30 : 0;
        const jitter = (r4 - 0.5) * 30 + fleck;
        const [red, green, blue] = sample.color;
        const color = `rgb(${channel(red + jitter)},${channel(
          green + jitter + (r2 - 0.5) * 10
        )},${channel(blue + jitter - (r2 - 0.5) * 10)})`;
        // Lower dots come first, so the picture grows up from the bottom edge.
        const at =
          sample.kind === 'sun'
            ? DISC_START + r3 * 0.22
            : Math.min(1, ((height - py) / height) * 0.74 + r3 * 0.26);
        target.push({
          x: px,
          y: py,
          r: 0.95 + r2 * 0.7,
          color,
          at,
          kind: sample.kind,
        });
      };

      // A flat picture needs only the nearest visible sample. During a pan,
      // each ridge also needs a strip behind the next crest and its trees.
      let layer = last;
      while (layer >= first && y < ridge(layer, x)) {
        layer -= 1;
      }
      const tree = treeAt(forest, layer, x, y);
      if (tree) {
        add(tree, tree.layer ?? layer);
        if (!split) {
          continue;
        }
      }
      if (layer < first) {
        if (!near) {
          add(skyAt(x, y, disc, forest), 0);
        }
        continue;
      }
      for (let i = layer; i >= first; i -= 1) {
        const top = ridge(i, x);
        if (y >= top && i !== tree?.layer) {
          add(hillAt(i, x, y, forest), i);
        }
        if (
          !split ||
          i === first ||
          y - top > travel(layer) - travel(i - 1) + 4
        ) {
          break;
        }
      }
    }
  }

  if (!near && sky?.stars) {
    // Clear sky fades out over the last stretch above the ridge and round the moon.
    const open = (x: number, y: number) => {
      if (treeAt(forest, -1, x, y)) {
        return 0;
      }
      const fromMoon = Math.hypot(x - disc.x, y - disc.y) - SUN_R - 30;
      const aboveRidge = ridge(0, x) - y - 14;
      return clamp(Math.min(fromMoon, aboveRidge) / 40, 0, 1);
    };
    const heavens = split?.bands.at(0) ?? dots;
    heavens.push(...starDots({ width, height, scale }, bg, open));
  }
  return dots.sort((a, b) => a.at - b.at);
}

function parseColor(value: string): RGB {
  const match = HEX.exec(value.trim());
  if (!match?.[1]) {
    return PAGE_LIGHT;
  }
  const n = Number.parseInt(match[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function drawUntil(
  ctx: CanvasRenderingContext2D,
  dots: Dot[],
  start: number,
  p: number
) {
  let drawn = start;
  let last = '';
  let dot = dots.at(drawn);
  while (dot && dot.at <= p) {
    if (dot.color !== last) {
      last = dot.color;
      ctx.fillStyle = last;
    }
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, TURN);
    ctx.fill();
    drawn += 1;
    dot = dots.at(drawn);
  }
  return drawn;
}

// Extra movement relative to the distant skyline, in scene units.
// Adjacent ridges separate slightly more as they approach the viewer.
const travel = (index: number) => index * (8 + index * 0.95);

/** Crop to the painted band so a ridge never needs a full-screen texture. */
function paintBand(
  container: HTMLElement,
  dots: Dot[],
  layer: number,
  background: string
) {
  const width = container.clientWidth;
  const height = container.clientHeight;
  const scale = sceneScale(width);
  const near = layer >= NEAR;
  const origin = near ? OVERLAP : height - SCENE_HEIGHT * scale;
  let top = height;
  let bottom = 0;
  for (const dot of dots) {
    top = Math.min(top, dot.y - 2);
    bottom = Math.max(bottom, dot.y + 2);
  }
  top = layer === 0 ? 0 : Math.max(0, Math.floor(top));
  const bandHeight = Math.min(height, Math.ceil(bottom)) - top;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx || bandHeight <= 0) {
    return null;
  }
  const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
  canvas.dataset.ridge = String(layer);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(bandHeight * dpr);
  canvas.style.top = `${top}px`;
  canvas.style.height = `${bandHeight}px`;
  canvas.style.setProperty('--drop', `${travel(layer) * scale}px`);
  ctx.setTransform(dpr, 0, 0, dpr, 0, -top * dpr);
  // Block the dots of the more distant slope up to this crest, leaving
  // the crowns of its own trees free to move through the air above it.
  if (layer > 0) {
    ctx.fillStyle = background;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 1) {
      ctx.lineTo(x, origin + ridge(layer, x / scale) * scale);
    }
    ctx.lineTo(width, height);
    ctx.fill();
  }
  container.append(canvas);
  dots.sort((a, b) => a.at - b.at);
  let drawn = 0;
  return (share: number) => {
    const u = clamp(near ? share / 0.72 : (share - 0.36) / 0.64, 0, 1);
    drawn = drawUntil(ctx, dots, drawn, u < 1 ? smooth(u) : ALL);
  };
}

/** Only the introduction needs depth. Grow all bands on one clock, then
 * release the dots and let CSS move their canvases during the descent. */
export function mountOpeningHills(
  far: HTMLElement,
  front: HTMLElement,
  options: {
    background: string;
    sky: Sky;
    growthMs: number;
    onGrown: () => void;
  }
) {
  const { background, sky, growthMs, onGrown } = options;
  const bands = Array.from({ length: CLOSEST + 1 }, (): Dot[] => []);
  const bg = parseColor(background);
  for (const container of [far, front]) {
    landscapeDots(
      { width: container.clientWidth, height: container.clientHeight },
      bg,
      sky,
      { near: container === front, bands }
    );
  }
  const painters = bands.map((dots, i) =>
    paintBand(i < NEAR ? far : front, dots, i, background)
  );
  far.dataset.hills = 'growing';
  let start = 0;
  const step = (now: number) => {
    start ||= now;
    const share = (now - start) / growthMs;
    for (const paint of painters) {
      paint?.(share);
    }
    if (share < 1) {
      frame = requestAnimationFrame(step);
    } else {
      painters.length = 0;
      far.dataset.hills = 'grown';
      onGrown();
    }
  };
  let frame = requestAnimationFrame(step);
  return () => {
    cancelAnimationFrame(frame);
    far.replaceChildren();
    front.replaceChildren();
  };
}

/** Where the picture is: not yet started, growing up from the bottom, or finished. */
export type HillsPhase = 'waiting' | 'growing' | 'grown';
/** Fired on the canvas (it bubbles) each time the phase changes; `detail` is the phase. */
export const HILLS_EVENT = 'hillsphase';

export type HillScene = {
  width: number;
  height: number;
  dpr: number;
  disc: Disc & { radius: number };
  horizon: (x: number) => number;
};

export type TeaHills = {
  replay(): void;
  /** Repaint for a new page colour (theme change) or a new hour. */
  setScene(background: string, sky?: Sky): void;
  destroy(): void;
};

/**
 * Paints the hills on `canvas`. The picture grows once when the canvas first
 * scrolls into view and on replay. When the visitor asks for
 * reduced motion, it is simply drawn finished.
 */
export function mountTeaHills(
  canvas: HTMLCanvasElement,
  opts: {
    background: string;
    sky?: Sky;
    /** Told each time the picture starts growing or finishes. */
    onPhase?: (phase: HillsPhase) => void;
    onDiscVisible?: (visible: boolean) => void;
    onScene?: (scene: HillScene) => () => void;
  }
): TeaHills {
  // Asked each time, not once: the visitor can turn reduced motion on while
  // the page is open.
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const quiet = () => calm.matches;
  /**
   * wanted: the footer is, or has been, close enough to be worth working out.
   * built: the dots exist and the canvas is sized.
   * played: the growing has run, or been skipped.
   * near: the footer is within a screen of the window right now.
   * stale: the size, colour or sky changed while it was far away.
   */
  const made = {
    wanted: false,
    built: false,
    played: false,
    near: false,
    stale: false,
  };
  let bg = parseColor(opts.background);
  let sky = opts.sky;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let dots: Dot[] = [];
  let drawn = 0;
  let progress = 0;
  let frame: number | null = null;

  // Input follows the geometry, even while the dots are growing. A replay or a
  // change of size, hour or theme retires its flights and hit targets together.
  let detach: (() => void) | undefined;
  const bindScene = () => {
    const scale = sceneScale(width);
    const top = SCENE_HEIGHT - height / scale;
    const disc = discFor(sky, width / scale, top);
    detach = opts.onScene?.({
      width,
      height,
      dpr,
      disc: {
        moon: disc.moon,
        x: disc.x * scale,
        y: (disc.y - top) * scale,
        radius: SUN_R * scale,
      },
      horizon: (x) => (ridge(0, x / scale) - top) * scale,
    });
  };

  let phase: HillsPhase | null = null;
  const enter = (next: HillsPhase) => {
    if (next !== phase) {
      phase = next;
      opts.onPhase?.(next);
    }
  };

  const stop = () => {
    detach?.();
    detach = undefined;
    if (frame !== null) {
      cancelAnimationFrame(frame);
    }
    frame = null;
  };

  /** Size the canvas and work out the dots. False if the canvas has no size yet. */
  const build = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!(w && h)) {
      return false;
    }
    dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    width = w;
    height = h;
    dots = hillDots(w, h, bg, sky);
    drawn = 0;
    return true;
  };

  /** Draw the dots that appear up to `p`, on top of what is already there. */
  const grow = (p: number) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawn = drawUntil(ctx, dots, drawn, p);
    if (p >= DISC_START !== progress >= DISC_START) {
      opts.onDiscVisible?.(p >= DISC_START);
    }
    progress = p;
  };

  /** Clear and draw everything up to `p`. */
  const paint = (p: number) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    drawn = 0;
    grow(p);
  };

  const play = () => {
    stop();
    made.played = true;
    enter('growing');
    paint(0);
    bindScene();
    let began = 0;
    const step = (now: number) => {
      began ||= now;
      const u = Math.min(1, (now - began) / GROW_MS);
      grow(u < 1 ? 1 - (1 - u) * (1 - u) : ALL);
      frame = u < 1 ? requestAnimationFrame(step) : null;
      if (u >= 1) {
        enter('grown');
      }
    };
    frame = requestAnimationFrame(step);
  };

  /** The whole picture at once, with nothing left to play. */
  const finishNow = () => {
    stop();
    made.played = true;
    paint(ALL);
    enter('grown');
    bindScene();
  };

  /**
   * Rebuild for a new size, colour or sky, keeping how far the picture had
   * grown. Growing that is under way is not cut short: the next frame carries
   * on from the same point with the new dots.
   */
  const rebuild = () => {
    detach?.();
    detach = undefined;
    if (!build()) {
      return;
    }
    made.built = true;
    made.stale = false;
    if (quiet()) {
      finishNow();
    } else {
      paint(progress);
      if (phase === 'grown' || phase === 'growing') {
        bindScene();
      }
    }
  };

  /**
   * Work the picture out, the first time it is wanted. Until the footer is
   * near, nothing is computed: most visits to a page never scroll this far.
   */
  const ensure = () => {
    made.wanted = true;
    if (!made.built) {
      rebuild();
    }
  };

  /**
   * The size, colour or sky changed. Redraw now if the footer is near; if it
   * is far away, leave the old picture and redraw on the way back.
   */
  const refresh = () => {
    if (!made.wanted) {
      return;
    }
    if (made.near) {
      rebuild();
    } else {
      made.stale = true;
    }
  };

  const playOnce = () => {
    ensure();
    if (!(made.played || quiet()) && dots.length) {
      play();
    }
  };

  let near: IntersectionObserver | null = null;
  let seen: IntersectionObserver | null = null;
  let fallback = 0;
  if (!quiet()) {
    enter('waiting');
  }
  if (typeof IntersectionObserver === 'undefined') {
    // No way to know where the footer is: work it out now, play it shortly.
    made.near = true;
    ensure();
    fallback = window.setTimeout(playOnce, NO_OBSERVER_DELAY_MS);
  } else {
    near = new IntersectionObserver(
      (entries) => {
        made.near = entries.at(-1)?.isIntersecting ?? false;
        if (!made.near) {
          return;
        }
        if (made.built && made.stale) {
          rebuild();
        } else {
          ensure();
        }
      },
      { rootMargin: NEAR_MARGIN }
    );
    near.observe(canvas);
    seen = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          playOnce();
        }
      },
      { threshold: IN_VIEW }
    );
    seen.observe(canvas);
  }

  // Reduced motion turned on while the page is open: stop growing, show it all.
  const onCalm = () => {
    if (calm.matches && made.built) {
      finishNow();
    }
  };
  calm.addEventListener('change', onCalm);

  let settle = 0;
  const resized =
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(() => {
          // While the window is being dragged the old picture is stretched;
          // the new one is worked out once, when the dragging stops.
          window.clearTimeout(settle);
          settle = window.setTimeout(() => {
            const same =
              canvas.clientWidth === width && canvas.clientHeight === height;
            if (!same) {
              refresh();
            }
          }, RESIZE_SETTLE_MS);
        });
  resized?.observe(canvas);

  const replay = () => {
    ensure();
    if (quiet() || !dots.length) {
      return;
    }
    play();
  };

  return {
    replay,
    setScene(background, nextSky) {
      const next = parseColor(background);
      if (next.join(',') === bg.join(',') && nextSky === sky) {
        return;
      }
      bg = next;
      sky = nextSky;
      refresh();
    },
    destroy() {
      stop();
      near?.disconnect();
      seen?.disconnect();
      calm.removeEventListener('change', onCalm);
      resized?.disconnect();
      window.clearTimeout(fallback);
      window.clearTimeout(settle);
    },
  };
}
