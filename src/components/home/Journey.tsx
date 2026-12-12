'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import {
  birdSpecks,
  cloudSpecks,
  FLOCK_SIZE,
  paintSpecks,
  starSpecks,
} from '@/lib/hero-sky';
import { minutesOf, skyAt } from '@/lib/sky';
import { mountTeaHills } from '@/lib/tea-hills';
import { shownTime, THEME_EVENT } from '@/lib/theme';
import { skyMinuteFor } from '@/lib/time-of-day';

const CLOUDS = [
  { seed: 31, width: 270, height: 76, left: '6%', top: '24%' },
  { seed: 85, width: 156, height: 52, left: '72%', top: '34%' },
  { seed: 73, width: 240, height: 70, left: '30%', top: '16%' },
  { seed: 26, width: 334, height: 102, left: '81%', top: '-19%' },
  { seed: 52, width: 250, height: 78, left: '-6%', top: '-27%' },
];

const CLOUD_INK = {
  morning: '176,128,134',
  day: '112,144,173',
  evening: '192,128,94',
  night: '185,197,223',
};

function paintView(root: HTMLDivElement, duration: number) {
  const hills = root.querySelector<HTMLCanvasElement>('.journey-hills');
  const flock = root.querySelector<HTMLCanvasElement>('.journey-flock');
  const stars = root.querySelector<HTMLCanvasElement>('.journey-stars');
  if (!(hills && flock && stars)) {
    return;
  }
  const time = shownTime();
  const night = time === 'night';
  const sky = skyAt(skyMinuteFor(time, minutesOf(new Date())), night);
  const width = root.clientWidth;
  const height = root.clientHeight;
  const phone = width <= 760;
  const zoom = Math.max(0.82, Math.min(2.4, height / (phone ? 540 : 480)));
  hills.style.width = `${Math.ceil(width / zoom)}px`;
  hills.style.transform = `scale(${zoom})`;
  // Keep the disc in frame at sunrise and sunset on very narrow screens.
  const inset = Math.min(0.45, (46 * zoom) / width);
  const landscape = mountTeaHills(hills, {
    background: getComputedStyle(root).getPropertyValue('--bg'),
    sky: { ...sky, x: Math.max(inset, Math.min(1 - inset, sky.x)) },
    onPhase: (phase) => {
      hills.dataset.hills = phase;
    },
    sceneScale: 1,
    growthMs: duration * 0.34,
  });
  if (night) {
    paintSpecks(stars, { width, height }, starSpecks(63, width, height), {
      rgb: '232,235,255',
      strength: 0.85,
    });
  }
  for (const cloud of CLOUDS) {
    const canvas = root.querySelector<HTMLCanvasElement>(
      `[data-cloud="${cloud.seed}"]`
    );
    if (canvas) {
      paintSpecks(
        canvas,
        cloud,
        cloudSpecks(cloud.seed, cloud.width, cloud.height),
        { rgb: CLOUD_INK[time], strength: night ? 0.22 : 0.6 }
      );
    }
  }
  let frame = 0;
  let previous = 0;
  const beat = (now: number) => {
    frame = requestAnimationFrame(beat);
    if (now - previous < 32) {
      return;
    }
    previous = now;
    paintSpecks(flock, FLOCK_SIZE, birdSpecks(now / 100), {
      rgb: '49,62,72',
      strength: 0.86,
    });
  };
  if (!night) {
    frame = requestAnimationFrame(beat);
  }
  return () => {
    cancelAnimationFrame(frame);
    landscape.destroy();
  };
}

// Keep the actual document at the top. Only the illustration moves. Delay
// the transcript observer until the introduction ends or is interrupted.
export function useJourney() {
  const stage = useRef<HTMLDivElement>(null);
  const [arriving, setArriving] = useState(false);
  useLayoutEffect(() => {
    const html = document.documentElement;
    const root = stage.current;
    if (!root || html.dataset.journey !== 'waiting') {
      setArriving(false);
      return;
    }
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const events = new AbortController();
    const options = { signal: events.signal, passive: true };
    let stop: (() => void) | undefined;
    let timeout = 0;
    let frame = 0;
    const clear = () => {
      events.abort();
      cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
      stop?.();
      html.style.removeProperty('--journey-duration');
    };
    const finish = () => {
      clear();
      delete html.dataset.journey;
      setArriving(false);
    };
    if (scrollY || calm.matches) {
      finish();
      return;
    }
    setArriving(true);
    for (const type of [
      'wheel',
      'scroll',
      'click',
      'keydown',
      'focusin',
      'pagehide',
      'resize',
      THEME_EVENT,
    ]) {
      window.addEventListener(type, finish, options);
    }
    // A tap must end on the illustration. Removing it on pointerdown
    // lets a synthetic click hit the Listen button underneath on iOS.
    root.addEventListener(
      'touchend',
      (event) => {
        if (event.cancelable) {
          event.preventDefault();
        }
        finish();
      },
      { signal: events.signal, passive: false }
    );
    calm.addEventListener('change', finish, options);
    document.addEventListener('visibilitychange', finish, options);
    frame = requestAnimationFrame(() => {
      if (!html.dataset.journey) {
        finish();
        return;
      }
      const duration = root.clientWidth <= 760 ? 1900 : 2450;
      timeout = window.setTimeout(finish, duration);
      html.style.setProperty('--journey-duration', `${duration}ms`);
      html.dataset.journey = 'playing';
      stop = paintView(root, duration);
    });
    return () => {
      clear();
      if (html.dataset.journey === 'playing') {
        delete html.dataset.journey;
      }
    };
  }, []);
  return { stage, arriving };
}

export function Journey() {
  return (
    <>
      <canvas className="journey-stars" />
      <div className="journey-distance">
        {CLOUDS.map(({ seed, left, top, width, height }) => (
          <canvas
            className="journey-cloud"
            data-cloud={seed}
            key={seed}
            style={{ left, top, width, height }}
          />
        ))}
      </div>
      <div className="journey-ridge">
        <canvas className="journey-hills" />
      </div>
      <canvas className="journey-flock" />
    </>
  );
}
