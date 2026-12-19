'use client';

import { type CSSProperties, useEffect, useRef } from 'react';
import {
  birdSpecks,
  cloudSpecks,
  FLOCK_SIZE,
  growOrder,
  paintSpecks,
  type Speck,
  starSpecks,
} from '@/lib/hero-sky';
import { HILLS_EVENT, type HillsPhase } from '@/lib/tea-hills';
import { shownTime, THEME_EVENT } from '@/lib/theme';
import type { TimeOfDay } from '@/lib/time-of-day';

type Size = { width: number; height: number };
type Ink = { rgb: string; strength: number };

/** One cloud: its size, how far down it floats, where it starts, how fast it drifts. */
export type Cloud = {
  seed: number;
  width: number;
  height: number;
  top: string;
  /** Where it rests, and starts from, as a share of the sky's width. */
  start: number;
  /**
   * Pixels a second. A speed, not a crossing time: the same gentle pace on a
   * phone and on a very wide screen, where a fixed time made it crawl or race.
   */
  speed: number;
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
  /**
   * Over the footer hills: stay empty while the hills grow, then grow the
   * clouds in dot by dot, and only then let them drift and send the birds.
   */
  afterHills?: boolean;
};

const STAR_SEED = 5;
/** How long the clouds take to grow in once the hills are done. */
const CLOUDS_GROW_MS = 1100;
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

/** The width assumed until the sky has been measured (and when scripts are off). */
const USUAL_WIDTH = 1200;

/** How long one crossing takes at the cloud's speed, and how far in it starts. */
function drift(cloud: Cloud, skyWidth: number) {
  const seconds = (skyWidth + cloud.width) / cloud.speed;
  return {
    '--drift': `${seconds.toFixed(1)}s`,
    // Negative, so the cloud is already part-way across at the start.
    '--head-start': `${(-cloud.start * seconds).toFixed(1)}s`,
  };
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

/** A cloud's dots in the order they grow in. Worked out once per cloud. */
const grown = new Map<string, Speck[]>();
function cloudDots(cloud: Cloud): Speck[] {
  const key = `${cloud.seed}:${cloud.width}:${cloud.height}`;
  let dots = grown.get(key);
  if (!dots) {
    const specks = cloudSpecks(cloud.seed, cloud.width, cloud.height);
    dots = growOrder(specks, cloud.seed);
    grown.set(key, dots);
  }
  return dots;
}

/** Draw the clouds for the time of day shown, as far as they have grown (0 to 1). */
function paintClouds(root: HTMLElement, look: SkyLook, share: number) {
  const time = shownTime();
  const ink = {
    rgb: INK[time].cloud,
    strength: time === 'night' ? look.nightClouds : DAY_CLOUDS,
  };
  for (const cloud of look.clouds) {
    const dots = cloudDots(cloud);
    const some = dots.slice(0, Math.ceil(dots.length * share));
    const canvas = part(root, `cloud-${cloud.seed}`);
    draw(canvas, cloud, some, ink);
    if (canvas && root.clientWidth) {
      for (const [name, value] of Object.entries(
        drift(cloud, root.clientWidth)
      )) {
        if (canvas.style.getPropertyValue(name) !== value) {
          canvas.style.setProperty(name, value);
        }
      }
    }
  }
}

/**
 * Draw every canvas for the time of day shown. Where the sky is not
 * displayed nothing is drawn.
 */
function paintSky(root: HTMLElement, look: SkyLook, share: number) {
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
  const { ink } = INK[time];
  paintClouds(root, look, share);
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
 * For a sky over the hills: keep it empty while they grow, then grow the
 * clouds in. `on.share` records how much of the clouds is drawn, so a repaint
 * for a new size or time of day keeps it; `on.out` says whether they are all
 * out, which the birds wait for. Returns the function that stops listening.
 */
function followHills(
  root: HTMLElement,
  look: SkyLook,
  on: { share: (share: number) => void; out: (out: boolean) => void }
): () => void {
  const set = on.share;
  const block = root.parentElement;
  // Asked each time: reduced motion can be turned on while the page is open.
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;

  const finish = () => {
    set(1);
    paintClouds(root, look, 1);
    root.dataset.clouds = 'out';
    on.out(true);
  };

  const onPhase = (phase: HillsPhase | undefined) => {
    cancelAnimationFrame(frame);
    if (phase !== 'grown') {
      set(0);
      paintClouds(root, look, 0);
      root.dataset.clouds = 'waiting';
      on.out(false);
      return;
    }
    if (calm.matches) {
      finish();
      return;
    }
    root.dataset.clouds = 'growing';
    let began = 0;
    const step = (now: number) => {
      began ||= now;
      const share = Math.min(1, (now - began) / CLOUDS_GROW_MS);
      if (share < 1) {
        set(share);
        paintClouds(root, look, share);
        frame = requestAnimationFrame(step);
      } else {
        finish();
      }
    };
    frame = requestAnimationFrame(step);
  };

  const listen = (event: Event) =>
    onPhase((event as CustomEvent<HillsPhase>).detail);
  block?.addEventListener(HILLS_EVENT, listen);
  // Reduced motion turned on mid-growth: the clouds are simply all out.
  const onCalm = () => {
    if (calm.matches && root.dataset.clouds === 'growing') {
      cancelAnimationFrame(frame);
      finish();
    }
  };
  calm.addEventListener('change', onCalm);
  // The hills may have mounted first; pick up where they are.
  const hills = block?.querySelector<HTMLElement>('[data-hills]');
  onPhase(hills?.dataset.hills as HillsPhase | undefined);

  return () => {
    cancelAnimationFrame(frame);
    calm.removeEventListener('change', onCalm);
    block?.removeEventListener(HILLS_EVENT, listen);
  };
}

/**
 * Mark the sky paused while it is off screen or the tab is hidden, and call
 * `onSeen` once it is properly in view. Returns the function that stops watching.
 */
function watchView(root: HTMLElement, onSeen: () => void): () => void {
  let onScreen = true;
  const pause = () => {
    if (document.hidden || !onScreen) {
      root.dataset.paused = '';
    } else {
      root.removeAttribute('data-paused');
    }
  };
  pause();
  document.addEventListener('visibilitychange', pause);
  if (typeof IntersectionObserver === 'undefined') {
    onSeen();
    return () => document.removeEventListener('visibilitychange', pause);
  }
  const seen = new IntersectionObserver(
    (entries) => {
      const entry = entries.at(-1);
      onScreen = entry?.isIntersecting ?? true;
      if (entry && entry.intersectionRatio >= SEEN) {
        onSeen();
      }
      pause();
    },
    { threshold: [0, SEEN] }
  );
  seen.observe(root);
  return () => {
    document.removeEventListener('visibilitychange', pause);
    seen.disconnect();
  };
}

const BIRD_LIFT = -18;
const CLOUD_LIFT = -5;
const PUSH = 24;
const FALLOFF = 40;
const VERTICAL_PUSH = 0.16;
const REACH = 138;
const SETTLE_MS = 420;

/** Listen through the artwork. It must never intercept a link or a swipe.
 * Individual translations add to the clouds' existing CSS drift. */
function skyBreeze(root: HTMLElement) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const parts = root.querySelectorAll<HTMLElement>('.sky-cloud, .sky-birds');
  const pending = { frame: 0, x: 0, y: 0 };
  let timer = 0;
  const rest = () => {
    cancelAnimationFrame(pending.frame);
    pending.frame = 0;
    clearTimeout(timer);
    for (const item of parts) {
      item.style.removeProperty('translate');
    }
  };
  const respond = (event: PointerEvent) => {
    if (calm.matches || root.hasAttribute('data-paused')) {
      return;
    }
    // Use the last position in a frame, including when a click dismisses
    // the opening and the pointer immediately moves into the sky.
    pending.x = event.clientX;
    pending.y = event.clientY;
    if (pending.frame) {
      return;
    }
    pending.frame = requestAnimationFrame(() => {
      pending.frame = 0;
      const { x, y } = pending;
      const area = root.getBoundingClientRect();
      if (
        !area.width ||
        x < area.left ||
        x > area.right ||
        y < area.top ||
        y > area.bottom
      ) {
        return;
      }
      for (const item of parts) {
        const box = item.getBoundingClientRect();
        if (!box.width) {
          continue;
        }
        const dx = box.left + box.width / 2 - x;
        const dy = box.top + box.height / 2 - y;
        const gain = Math.max(0, 1 - Math.hypot(dx, dy) / REACH);
        const birds = item.dataset.part === 'birds';
        const lift = birds ? BIRD_LIFT : CLOUD_LIFT;
        const away = Math.tanh(dx / FALLOFF) * PUSH;
        item.style.translate = `${away * gain}px ${(lift + dy * VERTICAL_PUSH) * gain}px`;
      }
      clearTimeout(timer);
      timer = window.setTimeout(rest, SETTLE_MS);
    });
  };
  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  window.addEventListener('pointermove', respond, options);
  window.addEventListener('pointerdown', respond, options);
  calm.addEventListener('change', rest, options);
  return () => {
    events.abort();
    rest();
  };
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
    // How much of each cloud is drawn: all of it, unless it waits for the hills.
    let share = look.afterHills ? 0 : 1;
    const paint = () => paintSky(root, look, share);
    // The birds set off once the sky has been properly in view and, over the
    // hills, the clouds are out. With reduced motion nothing moves, so they
    // rest in place without waiting to be seen.
    let inView = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cloudsOut = !look.afterHills;
    const birds = () => {
      if (inView && cloudsOut) {
        root.dataset.seen = '';
      } else {
        root.removeAttribute('data-seen');
      }
    };

    paint();
    const unfollow = look.afterHills
      ? followHills(root, look, {
          share: (next) => {
            share = next;
          },
          out: (out) => {
            cloudsOut = out;
            birds();
          },
        })
      : null;
    const stopBreeze = skyBreeze(root);
    const unwatch = watchView(root, () => {
      inView = true;
      birds();
    });
    window.addEventListener(THEME_EVENT, paint);
    // Fires when the window crosses a width where the sky appears, too.
    const resized =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(paint);
    resized?.observe(root);
    // Words beside the sky reflow when the window or the font changes.
    if (root.parentElement && look.gapAfterText) {
      resized?.observe(root.parentElement);
    }

    return () => {
      window.removeEventListener(THEME_EVENT, paint);
      resized?.disconnect();
      stopBreeze();
      unwatch();
      unfollow?.();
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
              ...drift(cloud, USUAL_WIDTH),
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
