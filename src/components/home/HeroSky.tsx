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
import { THEME_EVENT } from '@/lib/theme';

/** Each cloud: its size, how far down it floats, where it starts, how long one crossing takes. */
const CLOUDS = [
  { seed: 11, width: 210, height: 64, top: '8%', start: 0.14, seconds: 420 },
  { seed: 27, width: 150, height: 46, top: '44%', start: 0.56, seconds: 560 },
  { seed: 43, width: 118, height: 38, top: '72%', start: 0.3, seconds: 480 },
];
const STAR_SEED = 5;

/** Dot colours. Clouds take the blue-grey of the footer sky; birds and stars take the ink. */
const INK = {
  light: {
    cloud: { rgb: '128,152,172', strength: 0.5 },
    bird: { rgb: '27,27,31', strength: 0.5 },
    star: { rgb: '27,27,31', strength: 0 },
  },
  dark: {
    cloud: { rgb: '214,218,228', strength: 0.2 },
    bird: { rgb: '236,234,230', strength: 0.5 },
    star: { rgb: '236,234,230', strength: 0.75 },
  },
};

type Size = { width: number; height: number };
type Ink = { rgb: string; strength: number };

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

/** Draw every canvas for the current theme. On a phone the sky is not shown, so nothing is drawn. */
function paintSky(root: HTMLElement) {
  const { clientWidth: width, clientHeight: height } = root;
  if (!(width && height)) {
    return;
  }
  const dark = document.documentElement.classList.contains('dark');
  const ink = dark ? INK.dark : INK.light;
  for (const cloud of CLOUDS) {
    const specks = cloudSpecks(cloud.seed, cloud.width, cloud.height);
    draw(part(root, `cloud-${cloud.seed}`), cloud, specks, ink.cloud);
  }
  draw(part(root, 'birds'), FLOCK_SIZE, birdSpecks(), ink.bird);
  const stars = dark ? starSpecks(STAR_SEED, width, height) : [];
  draw(part(root, 'stars'), { width, height }, stars, ink.star);
  root.dataset.painted = dark ? 'dark' : 'light';
}

/**
 * A little sky in the empty space right of the home title, on wide screens
 * only: two or three faint clouds drifting, a flock that crosses once, and
 * stars in the dark theme. Decoration only. It is absolutely placed, so it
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
