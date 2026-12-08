'use client';

import { type CSSProperties, useEffect, useRef } from 'react';
import {
  birdSpecks,
  cloudSpecks,
  FLOCK_SIZE,
  paintSpecks,
  type Speck,
  starSpecks,
} from '@/lib/hero-sky';
import { shownTime, THEME_EVENT } from '@/lib/theme';
import type { TimeOfDay } from '@/lib/time-of-day';

type Size = { width: number; height: number };
type Ink = { rgb: string; strength: number };

/** Each cloud: its size, how far down it floats, where it starts, how long one crossing takes. */
const CLOUDS = [
  { seed: 11, width: 210, height: 64, top: '5%', start: 0.04, seconds: 420 },
  { seed: 27, width: 150, height: 46, top: '33%', start: 0.6, seconds: 560 },
  { seed: 58, width: 176, height: 54, top: '52%', start: 0.22, seconds: 500 },
  { seed: 43, width: 118, height: 38, top: '76%', start: 0.7, seconds: 480 },
];
const STAR_SEED = 5;
/** The space left between the end of the title and intro text and the sky. */
const GAP = 36;

/**
 * Dot colours for each time of day. Clouds take the colour of the footer sky
 * at that hour (rose, blue-grey, amber, pale); birds and stars take the ink.
 */
const INK: Record<TimeOfDay, { cloud: Ink; bird: Ink; star: Ink }> = {
  morning: {
    cloud: { rgb: '178,150,160', strength: 0.5 },
    bird: { rgb: '27,27,31', strength: 0.5 },
    star: { rgb: '27,27,31', strength: 0 },
  },
  day: {
    cloud: { rgb: '128,152,172', strength: 0.5 },
    bird: { rgb: '27,27,31', strength: 0.5 },
    star: { rgb: '27,27,31', strength: 0 },
  },
  evening: {
    cloud: { rgb: '196,146,118', strength: 0.5 },
    bird: { rgb: '27,27,31', strength: 0.5 },
    star: { rgb: '27,27,31', strength: 0 },
  },
  night: {
    cloud: { rgb: '214,218,228', strength: 0.2 },
    bird: { rgb: '236,234,230', strength: 0.5 },
    star: { rgb: '236,234,230', strength: 0.75 },
  },
};

/**
 * Where the words of the title and intro end, measured from the left of the
 * block they share with the sky. The boxes are wider than the words (the
 * title is balanced over two lines), so the words themselves are measured.
 */
function textEnd(block: HTMLElement): number {
  const left = block.getBoundingClientRect().left;
  let end = 0;
  for (const el of block.querySelectorAll('h1, p')) {
    const range = document.createRange();
    range.selectNodeContents(el);
    for (const rect of range.getClientRects()) {
      end = Math.max(end, rect.right - left);
    }
  }
  return end;
}

/** One named canvas of the sky. */
const part = (root: HTMLElement, name: string) =>
  root.querySelector<HTMLCanvasElement>(`canvas[data-part="${name}"]`);

function draw(
  canvas: HTMLCanvasElement | null,
  size: Size,
  specks: Speck[],
  ink: Ink
) {
  if (canvas) {
    paintSpecks(canvas, size, specks, ink);
  }
}

/**
 * Place the sky a small gap after the words, then draw every canvas for the
 * time of day shown. On a phone the sky is not shown, so nothing is drawn.
 */
function paintSky(root: HTMLElement) {
  const block = root.parentElement;
  if (block) {
    root.style.setProperty(
      '--sky-left',
      `${Math.ceil(textEnd(block)) + GAP}px`
    );
  }
  const { clientWidth: width, clientHeight: height } = root;
  if (!(width && height)) {
    return;
  }
  const time = shownTime();
  const ink = INK[time];
  for (const cloud of CLOUDS) {
    const specks = cloudSpecks(cloud.seed, cloud.width, cloud.height);
    draw(part(root, `cloud-${cloud.seed}`), cloud, specks, ink.cloud);
  }
  draw(part(root, 'birds'), FLOCK_SIZE, birdSpecks(), ink.bird);
  const stars = time === 'night' ? starSpecks(STAR_SEED, width, height) : [];
  draw(part(root, 'stars'), { width, height }, stars, ink.star);
  root.dataset.painted = time;
}

/**
 * A little sky in the empty space right of the home title, on wide screens
 * only: a few faint clouds drifting, a flock that crosses once, and stars
 * at night. It starts a small gap after the words and its colours follow the
 * time of day shown. Decoration only. It is absolutely placed, so it
 * takes no room, and CSS keeps it clear of the title and the controls. The
 * drift is a CSS animation, so nothing is redrawn while it moves; it is
 * paused off screen and in a hidden tab, and absent under reduced motion.
 */
export default function HeroSky() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) {
      return;
    }
    const paint = () => paintSky(root);

    let onScreen = true;
    const pause = () => {
      const paused = document.hidden || !onScreen;
      if (paused) {
        root.dataset.paused = '';
      } else {
        root.removeAttribute('data-paused');
      }
    };

    paint();
    pause();
    window.addEventListener(THEME_EVENT, paint);
    document.addEventListener('visibilitychange', pause);
    // Fires when the window crosses the width where the sky appears, too.
    const resized =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(paint);
    resized?.observe(root);
    // The words reflow when the window or the font changes; follow them.
    if (root.parentElement) {
      resized?.observe(root.parentElement);
    }
    const seen =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver((entries) => {
            onScreen = entries.at(-1)?.isIntersecting ?? true;
            pause();
          });
    seen?.observe(root);

    return () => {
      window.removeEventListener(THEME_EVENT, paint);
      document.removeEventListener('visibilitychange', pause);
      resized?.disconnect();
      seen?.disconnect();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="hero-sky"
      data-testid="hero-sky"
      ref={ref}
    >
      <canvas className="absolute inset-0 size-full" data-part="stars" />
      {CLOUDS.map((cloud) => (
        <canvas
          className="hero-cloud"
          data-part={`cloud-${cloud.seed}`}
          key={cloud.seed}
          style={
            {
              top: cloud.top,
              width: cloud.width,
              height: cloud.height,
              '--start': cloud.start,
              '--drift': `${cloud.seconds}s`,
              // Negative, so the cloud is already part-way across at load.
              '--head-start': `${-cloud.start * cloud.seconds}s`,
            } as CSSProperties
          }
        />
      ))}
      <canvas
        className="hero-birds"
        data-part="birds"
        style={{ width: FLOCK_SIZE.width, height: FLOCK_SIZE.height }}
      />
    </div>
  );
}
