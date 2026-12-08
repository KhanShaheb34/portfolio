/**
 * The footer sky by the visitor's clock: where the sun or the moon sits, and
 * what light falls on the hills. Everything here is pure; the clock is passed
 * in as minutes since local midnight.
 *
 * The colours below are the painting, like the numbers in tea-hills.ts, so the
 * lint rule for magic numbers is switched off for this file in biome.jsonc.
 * To change how a part of the day looks, edit its palette here.
 */

export type RGB = [number, number, number];

export type Palette = {
  /** Colour the hills lean towards, and how far (0 to 1). */
  tint: RGB;
  amount: number;
  /** Brightness of the hills; 1 is the picture as first painted. */
  light: number;
  /** The lit edge of the ridges and the bright side of the tea rows. */
  lit: RGB;
  /** Haze above the far ridge. */
  sky: RGB;
  /** The ring around the sun or moon, and how thick it is (0 to 1). */
  glow: RGB;
  halo: number;
  /** The sun or the moon itself. */
  body: RGB;
};

export type Sky = {
  body: 'sun' | 'moon';
  /** Across the picture, 0 (left edge) to 1 (right edge). */
  x: number;
  /** Height on the arc: 0 on the far ridge, 1 at the top. */
  lift: number;
  palette: Palette;
  stars: boolean;
};

const DAY = 1440;
const HALF_DAY = 720;
const SUNRISE = 6 * 60;
const SUNSET = 18 * 60;
/** The arc runs between these shares of the picture's width. */
const ARC_LEFT = 0.14;
const ARC_RIGHT = 0.86;

/** The picture as it was first painted: a clear mid-afternoon. */
export const AFTERNOON: Palette = {
  tint: [255, 255, 255],
  amount: 0,
  light: 1,
  lit: [182, 204, 122],
  sky: [166, 188, 204],
  glow: [248, 190, 152],
  body: [238, 129, 85],
  halo: 0.42,
};

/** Light theme after dark: the sun has just set, the hills go blue-grey. */
const NIGHT: Palette = {
  tint: [92, 108, 142],
  amount: 0.36,
  light: 0.8,
  lit: [150, 170, 150],
  sky: [142, 152, 182],
  glow: [232, 170, 150],
  body: [224, 104, 72],
  halo: 0.5,
};

/** Sunrise: rose over the hills, a deep peach sun on the ridge. */
const DAWN: Palette = {
  tint: [236, 168, 150],
  amount: 0.22,
  light: 0.94,
  lit: [222, 198, 136],
  sky: [200, 186, 198],
  glow: [250, 196, 164],
  body: [232, 112, 76],
  halo: 0.55,
};

/** Mid-morning: a little warmth left, the greens nearly clear. */
const MORNING: Palette = {
  tint: [255, 238, 196],
  amount: 0.06,
  light: 1,
  lit: [196, 208, 124],
  sky: [170, 192, 208],
  glow: [250, 204, 160],
  body: [240, 138, 90],
  halo: 0.4,
};

/** Midday: the brightest greens, a bluer sky, a lighter peach sun. */
const MIDDAY: Palette = {
  tint: [255, 255, 255],
  amount: 0,
  light: 1.07,
  lit: [192, 214, 126],
  sky: [158, 192, 216],
  glow: [250, 208, 170],
  body: [244, 150, 102],
  halo: 0.34,
};

/** Sunset: amber over everything, the sun at its deepest peach. */
const DUSK: Palette = {
  tint: [238, 150, 98],
  amount: 0.26,
  light: 0.9,
  lit: [228, 188, 118],
  sky: [208, 180, 176],
  glow: [250, 182, 140],
  body: [230, 108, 70],
  halo: 0.58,
};

/** Dark theme around midnight: the deepest blue, the moon at its palest. */
const DEEP_NIGHT: Palette = {
  tint: [34, 48, 78],
  amount: 0.5,
  light: 0.58,
  lit: [150, 170, 176],
  sky: [58, 70, 100],
  glow: [196, 202, 214],
  body: [232, 231, 228],
  halo: 0.24,
};

/** Dark theme around six, morning and evening: the blue hour, a shade lighter. */
const BLUE_HOUR: Palette = {
  tint: [58, 70, 112],
  amount: 0.42,
  light: 0.7,
  lit: [164, 176, 190],
  sky: [78, 86, 124],
  glow: [204, 206, 220],
  body: [228, 227, 226],
  halo: 0.28,
};

/** Dark theme by day: still a night picture, between the other two. */
const DARK_DAY: Palette = {
  tint: [40, 54, 84],
  amount: 0.46,
  light: 0.64,
  lit: [156, 172, 182],
  sky: [64, 76, 106],
  glow: [198, 204, 216],
  body: [232, 231, 228],
  halo: 0.24,
};

type Key = [minute: number, palette: Palette];

/** The light theme through the day. Each palette holds at its minute; between two it blends. */
const LIGHT_DAY: Key[] = [
  [0, NIGHT],
  [4 * 60 + 30, NIGHT],
  [SUNRISE, DAWN],
  [9 * 60, MORNING],
  [12 * 60, MIDDAY],
  [15 * 60 + 30, AFTERNOON],
  [SUNSET, DUSK],
  [20 * 60, NIGHT],
  [DAY, NIGHT],
];

const DARK_DAY_KEYS: Key[] = [
  [0, DEEP_NIGHT],
  [SUNRISE, BLUE_HOUR],
  [12 * 60, DARK_DAY],
  [SUNSET, BLUE_HOUR],
  [DAY, DEEP_NIGHT],
];

const wrap = (minutes: number) => ((minutes % DAY) + DAY) % DAY;

const blend = (a: number, b: number, t: number) => a + (b - a) * t;

const blendColor = (a: RGB, b: RGB, t: number): RGB => [
  blend(a[0], b[0], t),
  blend(a[1], b[1], t),
  blend(a[2], b[2], t),
];

/** Minutes since local midnight for a date. */
export function minutesOf(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

/**
 * Where the sun (light theme) or the moon (dark theme) sits.
 * The sun rises at six on the left, tops out at noon and sets at six on the
 * right; through the night it waits on the ridge where it set or will rise.
 * The moon does the same from dusk to dawn, and comes round once more by day,
 * so the dark theme always has a moon in the sky.
 */
export function arcAt(
  minutes: number,
  dark: boolean
): { x: number; lift: number } {
  const m = wrap(minutes);
  let t = 0;
  if (dark) {
    t = (wrap(m - SUNSET) % HALF_DAY) / HALF_DAY;
  } else if (m >= SUNSET) {
    t = 1;
  } else if (m > SUNRISE) {
    t = (m - SUNRISE) / HALF_DAY;
  }
  return {
    x: blend(ARC_LEFT, ARC_RIGHT, t),
    lift: Math.sin(Math.PI * t),
  };
}

/** The light on the hills at this minute. */
export function paletteAt(minutes: number, dark: boolean): Palette {
  const m = wrap(minutes);
  const keys = dark ? DARK_DAY_KEYS : LIGHT_DAY;
  let from: Key = keys[0] as Key;
  let to: Key = from;
  for (const key of keys) {
    to = key;
    if (key[0] > m) {
      break;
    }
    from = key;
  }
  const [start, a] = from;
  const [end, b] = to;
  if (a === b || end <= start) {
    return a;
  }
  const t = (m - start) / (end - start);
  return {
    tint: blendColor(a.tint, b.tint, t),
    amount: blend(a.amount, b.amount, t),
    light: blend(a.light, b.light, t),
    lit: blendColor(a.lit, b.lit, t),
    sky: blendColor(a.sky, b.sky, t),
    glow: blendColor(a.glow, b.glow, t),
    body: blendColor(a.body, b.body, t),
    halo: blend(a.halo, b.halo, t),
  };
}

/** The whole sky for a minute and a theme. */
export function skyAt(minutes: number, dark: boolean): Sky {
  return {
    body: dark ? 'moon' : 'sun',
    ...arcAt(minutes, dark),
    palette: paletteAt(minutes, dark),
    stars: dark,
  };
}
