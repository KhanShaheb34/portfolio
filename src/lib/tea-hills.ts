/**
 * The footer picture: tea hills near Sylhet with a low sun, painted in about
 * fifty thousand dots that grow up from the bottom edge.
 *
 * Lifted from the Footer board in the design canvas. The numbers below are the
 * painting itself (ridge heights, colours, densities), so they stay inline, and
 * the lint rules for magic numbers, bitwise operators and function complexity
 * are switched off for this one file in biome.jsonc.
 */

type RGB = [number, number, number];

/** One dot: where it is, how big, what colour, and when it appears (0 to 1). */
type Dot = { x: number; y: number; r: number; color: string; at: number };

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
type Sample = { color: RGB; density: number; kind: 'land' | 'sun' | 'tree' };

const SEED = 20_261_208;
const TURN = 6.2832;
const SCENE_HEIGHT = 390;
const GRID = 2.5;
const GROW_MS = 2800;
const IN_VIEW = 0.3;
const NO_OBSERVER_DELAY_MS = 1800;
const MAX_DPR = 2;
/** Past 1, so the last dots are certainly drawn. */
const ALL = 2;
const PAGE_LIGHT: RGB = [251, 251, 250];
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

const LIT: RGB = [182, 204, 122];
const TRUNK: RGB = [58, 50, 42];
const CROWN: RGB = [28, 62, 44];
const CROWN_LIT: RGB = [96, 140, 82];
const SUN: RGB = [238, 129, 85];
const GLOW: RGB = [248, 190, 152];
const SKY: RGB = [166, 188, 204];
const SUN_Y = 100;
const SUN_R = 30;

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const smooth = (t: number) => t * t * (3 - 2 * t);

function layerAt(index: number): Layer {
  const layer = LAYERS.at(index);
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
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d_2b_79_f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function plantTrees(rnd: () => number, sceneWidth: number): Tree[] {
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
    x += 70 + rnd() * 170;
  }
  // Nearest hills first, so the search below can stop early.
  return trees.sort((a, b) => b.l - a.l);
}

/** The trees and the page colour their haze fades into. */
type Forest = { trees: Tree[]; bg: RGB };

/** The tree covering this point, if any: crown or trunk colour. */
function treeAt(
  forest: Forest,
  layer: number,
  x: number,
  y: number
): Sample | null {
  const { trees, bg } = forest;
  for (const tree of trees) {
    if (tree.l < layer) {
      break;
    }
    const dx = x - tree.x;
    if (dx < -40 || dx > 40 || y < tree.top - 26 || y > tree.base) {
      continue;
    }
    const haze = layerAt(tree.l).hz * 0.8;
    for (const [ox, oy, radius] of tree.blobs) {
      const bx = dx - ox;
      const by = y - tree.top - oy;
      if ((bx * bx + by * by) / (radius * radius) < 1) {
        const lit = clamp(0.5 + (bx - by) / (radius * 1.6), 0, 1);
        return {
          color: mix(mix(CROWN, CROWN_LIT, lit), bg, haze),
          density: 0.97,
          kind: 'tree',
        };
      }
    }
    const half = 1.3 * tree.sc + 0.5;
    if (dx > -half && dx < half && y > tree.top) {
      return { color: mix(TRUNK, bg, haze), density: 0.97, kind: 'tree' };
    }
  }
  return null;
}

/** Sky: the sun, its glow, and a little haze above the far ridge. */
function skyAt(x: number, y: number, sunX: number, bg: RGB): Sample {
  const sx = x - sunX;
  const sy = y - SUN_Y;
  const distance = Math.sqrt(sx * sx + sy * sy);
  if (distance < SUN_R) {
    return { color: SUN, density: 0.97, kind: 'sun' };
  }
  const above = ridge(0, x) - y;
  const near = Math.max(0, 1 - Math.abs(sx) / 260);
  const haze = 0.6 * Math.exp(-above / 15);
  const glow = distance < SUN_R + 30 ? 0.42 * (1 - (distance - SUN_R) / 30) : 0;
  if (glow > haze) {
    return { color: GLOW, density: glow, kind: 'sun' };
  }
  return {
    color: mix(mix(SKY, GLOW, near), bg, 0.3),
    density: haze,
    kind: 'land',
  };
}

/** A hillside: tea rows, light from the slope, mist in the valleys. */
function hillAt(layer: number, x: number, y: number, bg: RGB): Sample {
  const l = layerAt(layer);
  const top = ridge(layer, x);
  const bottom = layer < FRONT ? ridge(layer + 1, x) : SCENE_HEIGHT;
  const depth = clamp((y - top) / Math.max(14, bottom - top), 0, 1);
  const slope = (ridge(layer, x + 3) - ridge(layer, x - 3)) / 6;
  const light = clamp(0.5 + slope * 1.5, 0, 1);
  let c: RGB = l.c;
  if (l.row) {
    let phase = (y - top) / l.row;
    if (layer === FRONT) {
      phase += 0.12 * Math.sin(x / 7 + Math.floor(phase) * 2.1);
    }
    const stripe = smooth(0.5 + 0.5 * Math.sin(phase * TURN - 1.4));
    const shade: RGB = [c[0] * 0.5, c[1] * 0.58, c[2] * 0.66];
    c = mix(mix(c, shade, 0.9), mix(c, LIT, 0.5), stripe);
  }
  const brightness = 0.8 + 0.36 * light - 0.1 * depth;
  c = [c[0] * brightness, c[1] * brightness, c[2] * brightness];
  if (y - top < 2.4) {
    c = mix(c, LIT, layer >= 2 ? 0.35 * light : 0.12);
  }
  let mist = 0;
  if (layer < FRONT) {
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

/** Every dot of the picture for a canvas of this size, in the order they appear. */
export function hillDots(width: number, height: number, bg: RGB): Dot[] {
  const rnd = seeded(SEED);
  const scale = clamp(width / 1200, 0.62, 1);
  const sceneWidth = width / scale;
  const forest: Forest = { trees: plantTrees(rnd, sceneWidth), bg };
  const sunX = sceneWidth * 0.76;

  const scene = (x: number, y: number): Sample => {
    let layer = -1;
    for (let i = FRONT; i >= 0; i -= 1) {
      if (y >= ridge(i, x)) {
        layer = i;
        break;
      }
    }
    const tree = treeAt(forest, layer, x, y);
    if (tree) {
      return tree;
    }
    return layer < 0 ? skyAt(x, y, sunX, bg) : hillAt(layer, x, y, bg);
  };

  const dots: Dot[] = [];
  for (let gy = 0; gy < height; gy += GRID) {
    for (let gx = 0; gx < width; gx += GRID) {
      const px = gx + rnd() * GRID;
      const py = gy + rnd() * GRID;
      const r1 = rnd();
      const r2 = rnd();
      const r3 = rnd();
      const r4 = rnd();
      const sample = scene(px / scale, SCENE_HEIGHT - (height - py) / scale);
      if (r1 >= sample.density) {
        continue;
      }
      const fleck = r2 > 0.93 && sample.kind !== 'sun' ? 30 : 0;
      const jitter = (r4 - 0.5) * 30 + fleck;
      const [red, green, blue] = sample.color;
      const color = `rgb(${channel(red + jitter)},${channel(
        green + jitter + (r2 - 0.5) * 10
      )},${channel(blue + jitter - (r2 - 0.5) * 10)})`;
      // Lower dots come first, so the picture grows up from the bottom edge.
      const at =
        sample.kind === 'sun'
          ? 0.78 + r3 * 0.22
          : Math.min(1, ((height - py) / height) * 0.74 + r3 * 0.26);
      dots.push({ x: px, y: py, r: 0.95 + r2 * 0.7, color, at });
    }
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

export type TeaHills = {
  /** Repaint for a new page colour (theme change). */
  setBackground(background: string): void;
  /** Grow the picture again from nothing. */
  replay(): void;
  destroy(): void;
};

/**
 * Paints the hills on `canvas`. The picture grows once when the canvas first
 * scrolls into view; a click grows it again. With `instant`, or when the
 * visitor asks for reduced motion, it is simply drawn finished.
 */
export function mountTeaHills(
  canvas: HTMLCanvasElement,
  opts: { background: string; instant?: boolean }
): TeaHills {
  const quiet =
    Boolean(opts.instant) ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let bg = parseColor(opts.background);
  let width = 0;
  let height = 0;
  let dpr = 1;
  let dots: Dot[] = [];
  let drawn = 0;
  let progress = 0;
  let frame: number | null = null;
  let played = false;

  const stop = () => {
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
    dots = hillDots(w, h, bg);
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
    played = true;
    paint(0);
    let began = 0;
    const step = (now: number) => {
      began ||= now;
      const u = Math.min(1, (now - began) / GROW_MS);
      // Ease out: quick at the bottom, slow at the top.
      grow(u < 1 ? 1 - (1 - u) * (1 - u) : ALL);
      frame = u < 1 ? requestAnimationFrame(step) : null;
    };
    frame = requestAnimationFrame(step);
  };

  /** Rebuild for a new size or colour, keeping how far the picture had grown. */
  const rebuild = () => {
    const p = frame === null ? progress : ALL;
    stop();
    if (!build()) {
      return;
    }
    if (quiet) {
      played = true;
      paint(ALL);
    } else {
      paint(p);
    }
  };

  let seen: IntersectionObserver | null = null;
  let fallback = 0;
  rebuild();
  if (!quiet) {
    if (typeof IntersectionObserver === 'undefined') {
      fallback = window.setTimeout(() => {
        if (!played && dots.length) {
          play();
        }
      }, NO_OBSERVER_DELAY_MS);
    } else {
      seen = new IntersectionObserver(
        (entries) => {
          if (!played && dots.length && entries.some((e) => e.isIntersecting)) {
            play();
          }
        },
        { threshold: IN_VIEW }
      );
      seen.observe(canvas);
    }
  }

  const resized =
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(() => {
          const same =
            canvas.clientWidth === width && canvas.clientHeight === height;
          if (!same) {
            rebuild();
          }
        });
  resized?.observe(canvas);

  const replay = () => {
    if (quiet || !(dots.length || build())) {
      return;
    }
    play();
  };
  canvas.addEventListener('click', replay);

  return {
    setBackground(background) {
      const next = parseColor(background);
      if (next.join(',') === bg.join(',')) {
        return;
      }
      bg = next;
      rebuild();
    },
    replay,
    destroy() {
      stop();
      seen?.disconnect();
      resized?.disconnect();
      window.clearTimeout(fallback);
      canvas.removeEventListener('click', replay);
    },
  };
}
