'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { homeEntry } from '@/lib/arrival';
import {
  birdSpecks,
  cloudSpecks,
  FLOCK_SIZE,
  paintSpecks,
  starSpecks,
} from '@/lib/hero-sky';
import { minutesOf, skyAt } from '@/lib/sky';
import { mountOpeningHills } from '@/lib/tea-hills';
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

function paintView(root: HTMLDivElement, onGrown: () => void) {
  const hills = root.querySelector<HTMLDivElement>('.journey-hills');
  const front = root.querySelector<HTMLDivElement>('.journey-front');
  const flock = root.querySelector<HTMLCanvasElement>('.journey-flock');
  const stars = root.querySelector<HTMLCanvasElement>('.journey-stars');
  if (!(hills && front && flock && stars)) {
    return;
  }
  const time = shownTime();
  const night = time === 'night';
  const sky = skyAt(skyMinuteFor(time, minutesOf(new Date())), night);
  const width = root.clientWidth;
  const height = root.clientHeight;
  const stopHills = mountOpeningHills(hills, front, {
    background: getComputedStyle(root).getPropertyValue('--bg'),
    sky,
    growthMs: width <= 760 ? 1350 : 1500,
    onGrown,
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
  // Translate independently of the timed ascent. Keep the painted edges
  // inside the viewport by limiting horizontal motion to the sky.
  const drift = (event: PointerEvent) => {
    const x = event.clientX / width - 0.5;
    const y = event.clientY / height - 0.5;
    root.style.setProperty('--pan-x', `${-x * 22}px`);
    root.style.setProperty('--pan-y', `${-y * 10}px`);
  };
  root.addEventListener('pointermove', drift, { passive: true });
  let previous = 0;
  const beat = (now: number) => {
    frame = requestAnimationFrame(beat);
    if (now - previous < 32) {
      return;
    }
    previous = now;
    paintSpecks(flock, FLOCK_SIZE, birdSpecks(now / 165), {
      rgb: '49,62,72',
      strength: 0.86,
    });
  };
  if (!night) {
    frame = requestAnimationFrame(beat);
  }
  return () => {
    cancelAnimationFrame(frame);
    root.removeEventListener('pointermove', drift);
    root.style.removeProperty('--pan-x');
    root.style.removeProperty('--pan-y');
    stopHills();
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
    // The script in <head> allows one opening per page load. Arriving by a
    // link from another page of the site goes straight to the conversation.
    if (
      !(root && html.hasAttribute('data-opening')) ||
      location.hash ||
      homeEntry().playback ||
      html.hasAttribute('data-journey-skipped')
    ) {
      delete html.dataset.opening;
      delete html.dataset.journeySkipped;
      delete html.dataset.journey;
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
      delete html.dataset.panning;
      html.style.removeProperty('--journey-duration');
    };
    const finish = () => {
      clear();
      delete html.dataset.journey;
      delete html.dataset.opening;
      setArriving(false);
    };
    if (calm.matches) {
      finish();
      return;
    }
    if (window.scrollY) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    html.dataset.journey = 'waiting';
    setArriving(true);
    for (const type of [
      'wheel',
      'click',
      'keydown',
      'focusin',
      'pagehide',
      'hashchange',
      'resize',
      THEME_EVENT,
    ]) {
      window.addEventListener(type, finish, options);
    }
    window.addEventListener(
      'scroll',
      () => {
        if (window.scrollY) {
          finish();
        }
      },
      options
    );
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
      const duration = root.clientWidth <= 760 ? 2150 : 2350;
      html.style.setProperty('--journey-duration', `${duration}ms`);
      html.dataset.journey = 'playing';
      // A stalled canvas must never block the conversation.
      timeout = window.setTimeout(finish, 6000);
      stop = paintView(root, () => {
        window.clearTimeout(timeout);
        timeout = window.setTimeout(() => {
          html.dataset.panning = '';
          timeout = window.setTimeout(finish, duration);
        }, 1000);
      });
    });
    return () => {
      clear();
      delete html.dataset.journey;
      // Strict Mode runs this once on the same visit; only leaving spends it.
      if (location.pathname !== '/') {
        delete html.dataset.opening;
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
        <div className="journey-hills tea-hills" />
        <div className="journey-front" />
      </div>
      <canvas className="journey-flock" />
    </>
  );
}
