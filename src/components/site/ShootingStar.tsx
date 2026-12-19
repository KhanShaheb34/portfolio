'use client';

import { useEffect, useRef } from 'react';
import { STAR_EVENT } from '@/lib/hill-play';
import { shownTime, THEME_EVENT } from '@/lib/theme';

const MS = 1000;
/** The first one comes this long after the night hills are seen, in seconds. */
const FIRST_SOONEST = 8;
const FIRST_LATEST = 28;
/** Later ones are rare. */
const NEXT_SOONEST = 50;
const NEXT_LATEST = 150;
/** Where it starts, as shares of the picture: the sky above the far ridge. */
const LEFTMOST = 0.1;
const RIGHTMOST = 0.7;
const HIGHEST = 0.04;
const LOWEST = 0.2;
const SEEN = 0.3;
const PERCENT = 100;
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

const between = (low: number, high: number) =>
  low + Math.random() * (high - low);

/**
 * One shooting star over the night hills, now and then. Decoration only.
 * It flies only while it could be seen: the night look, the hills on screen,
 * the tab in front. With reduced motion it is never there at all. Leaving any
 * of those cancels the one that was waiting, and a new wait starts on return.
 * It lies behind the hills canvas, like the clouds, so it passes behind the
 * moon and never over a hill.
 */
export default function ShootingStar() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const star = ref.current;
    if (!star) {
      return;
    }
    const calm = window.matchMedia(REDUCED_MOTION);
    const at = { seen: false, timer: 0, flown: 0 };

    const land = () => star.removeAttribute('data-fly');
    const cancel = () => {
      window.clearTimeout(at.timer);
      at.timer = 0;
      star.removeAttribute('data-waiting');
    };
    const wait = (soonest: number, latest: number) => {
      cancel();
      const can =
        at.seen && !document.hidden && !calm.matches && shownTime() === 'night';
      if (!can) {
        land();
        return;
      }
      star.dataset.waiting = '';
      at.timer = window.setTimeout(() => {
        star.style.scale = '';
        star.style.left = `${between(LEFTMOST, RIGHTMOST) * PERCENT}%`;
        star.style.top = `${between(HIGHEST, LOWEST) * PERCENT}%`;
        at.flown += 1;
        star.dataset.flown = String(at.flown);
        star.dataset.fly = '';
        wait(NEXT_SOONEST, NEXT_LATEST);
      }, between(soonest, latest) * MS);
    };
    const shoot = (event: Event) => {
      if (calm.matches || document.hidden || shownTime() !== 'night') {
        return;
      }
      const { x, y } = (event as CustomEvent<{ x: number; y: number }>).detail;
      // The mirrored trail extends left from the tap. Leave enough run-up
      // for the brightest part of the arc to clear the edges of the sky.
      const width = star.parentElement?.clientWidth ?? 0;
      const trail = star.offsetWidth;
      const reverse = x > width / 2;
      const left = reverse ? x - trail : x;
      const margin = trail / 2;
      star.style.left = `${Math.max(margin, Math.min(width - trail - margin, left))}px`;
      star.style.top = `${Math.max(24, y)}px`;
      star.style.scale = reverse ? '-1 1' : '1';
      star.dataset.fly = '';
      for (const animation of star.getAnimations()) {
        animation.currentTime = 0;
      }
      wait(NEXT_SOONEST, NEXT_LATEST);
    };
    const again = () => wait(FIRST_SOONEST, FIRST_LATEST);

    const view =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            (entries) => {
              at.seen = entries.some((entry) => entry.isIntersecting);
              again();
            },
            { threshold: SEEN }
          );
    if (star.parentElement) {
      view?.observe(star.parentElement);
    }
    star.parentElement?.addEventListener(STAR_EVENT, shoot);
    star.addEventListener('animationend', land);
    document.addEventListener('visibilitychange', again);
    window.addEventListener(THEME_EVENT, again);
    calm.addEventListener('change', again);
    return () => {
      cancel();
      view?.disconnect();
      star.parentElement?.removeEventListener(STAR_EVENT, shoot);
      star.removeEventListener('animationend', land);
      document.removeEventListener('visibilitychange', again);
      window.removeEventListener(THEME_EVENT, again);
      calm.removeEventListener('change', again);
    };
  }, []);

  return (
    <span
      aria-hidden="true"
      className="shooting-star"
      data-testid="shooting-star"
      ref={ref}
    />
  );
}
