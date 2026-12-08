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

/** One cloud: its size, how far down it floats, where it starts, how long one crossing takes. */
export type Cloud = {
  seed: number;
  width: number;
  height: number;
  top: string;
  /** Where it rests, and starts from, as a share of the sky's width. */
  start: number;
  seconds: number;
  /** Left out on a phone, where the sky is narrow. */
  wideOnly?: boolean;
};

/** What differs between the sky beside the home title and the one over the footer hills. */
export type SkyLook = {
  clouds: Cloud[];
  /** Stars at night. The footer has none here: its picture paints its own. */
  stars: boolean;
  /** Birds at night. */
  nightBirds: boolean;
  /** How strongly the clouds show at night (by day it is 0.5). */
  nightClouds: number;
  /** Start the sky this many pixels after the words that share its block (the home title). */
  gapAfterText?: number;
};

const STAR_SEED = 5;
/** The sky counts as seen once this much of it is on screen. */
const SEEN = 0.3;

/**
 * Dot colours for each time of day. Clouds take the colour of the footer sky
 * at that hour (rose, blue-grey, amber, pale); birds and stars take the ink.
 */
const INK: Record<TimeOfDay, { cloud: string; ink: string }> = {
  morning: { cloud: '178,150,160', ink: '27,27,31' },
  day: { cloud: '128,152,172', ink: '27,27,31' },
  evening: { cloud: '196,146,118', ink: '27,27,31' },
  night: { cloud: '214,218,228', ink: '236,234,230' },
};
const DAY_CLOUDS = 0.5;
const BIRDS = 0.5;
const STARS = 0.75;

/**
 * Where the words end, measured from the left of the block they share with
 * the sky. The boxes are wider than the words (the title is balanced over two
 * lines), so the words themselves are measured.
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
 * Draw every canvas for the time of day shown. Where the sky is not
 * displayed (the home one on a phone) nothing is drawn.
 */
function paintSky(root: HTMLElement, look: SkyLook) {
  const block = root.parentElement;
  if (block && look.gapAfterText) {
    const left = Math.ceil(textEnd(block)) + look.gapAfterText;
    root.style.setProperty('--sky-left', `${left}px`);
  }
  const { clientWidth: width, clientHeight: height } = root;
  if (!(width && height)) {
    return;
  }
  const time = shownTime();
  const night = time === 'night';
  const { cloud, ink } = INK[time];
  const cloudInk = {
    rgb: cloud,
    strength: night ? look.nightClouds : DAY_CLOUDS,
  };
  for (const c of look.clouds) {
    const specks = cloudSpecks(c.seed, c.width, c.height);
    draw(part(root, `cloud-${c.seed}`), c, specks, cloudInk);
  }
  const birds = night && !look.nightBirds ? [] : birdSpecks();
  draw(part(root, 'birds'), FLOCK_SIZE, birds, { rgb: ink, strength: BIRDS });
  const stars = night && look.stars ? starSpecks(STAR_SEED, width, height) : [];
  draw(part(root, 'stars'), { width, height }, stars, {
    rgb: ink,
    strength: STARS,
  });
  root.dataset.painted = time;
}

/**
 * A dotted sky in the style of the footer hills: a few faint clouds drifting
 * very slowly, a small flock of birds that crosses once after the sky is
 * first seen, and optionally stars at night. Its colours follow the time of
 * day shown. Decoration only: hidden from assistive technology, absolutely
 * placed by the class it is given so it takes no room. The movement is a CSS
 * animation of a few small canvases, so nothing is redrawn while it moves;
 * it is paused off screen and in a hidden tab, and under reduced motion
 * everything rests in place.
 */
export default function DottedSky({
  look,
  className,
  testId,
}: {
  look: SkyLook;
  className: string;
  testId: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) {
      return;
    }
    const paint = () => paintSky(root, look);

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
    // Fires when the window crosses a width where the sky appears, too.
    const resized =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(paint);
    resized?.observe(root);
    // Words beside the sky reflow when the window or the font changes.
    if (root.parentElement && look.gapAfterText) {
      resized?.observe(root.parentElement);
    }
    if (typeof IntersectionObserver === 'undefined') {
      root.dataset.seen = '';
    }
    const seen =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            (entries) => {
              const entry = entries.at(-1);
              onScreen = entry?.isIntersecting ?? true;
              // The birds set off the first time the sky is properly in view.
              if (entry && entry.intersectionRatio >= SEEN) {
                root.dataset.seen = '';
              }
              pause();
            },
            { threshold: [0, SEEN] }
          );
    seen?.observe(root);

    return () => {
      window.removeEventListener(THEME_EVENT, paint);
      document.removeEventListener('visibilitychange', pause);
      resized?.disconnect();
      seen?.disconnect();
    };
  }, [look]);

  return (
    <div
      aria-hidden="true"
      className={`dotted-sky ${className}`}
      data-testid={testId}
      ref={ref}
    >
      <canvas className="absolute inset-0 size-full" data-part="stars" />
      {look.clouds.map((cloud) => (
        <canvas
          className={cloud.wideOnly ? 'sky-cloud phone:hidden' : 'sky-cloud'}
          data-part={`cloud-${cloud.seed}`}
          key={cloud.seed}
          style={
            {
              top: cloud.top,
              width: cloud.width,
              height: cloud.height,
              '--start': cloud.start,
              '--drift': `${cloud.seconds}s`,
              // Negative, so the cloud is already part-way across at the start.
              '--head-start': `${-cloud.start * cloud.seconds}s`,
            } as CSSProperties
          }
        />
      ))}
      <canvas
        className="sky-birds"
        data-part="birds"
        style={{ width: FLOCK_SIZE.width, height: FLOCK_SIZE.height }}
      />
    </div>
  );
}
