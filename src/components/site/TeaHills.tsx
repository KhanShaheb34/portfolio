'use client';

import { useEffect, useRef, useState } from 'react';
import { minutesOf, skyAt } from '@/lib/sky';
import { everyMinuteInView } from '@/lib/sky-clock';
import { HILLS_EVENT, mountTeaHills } from '@/lib/tea-hills';
import { shownTime, THEME_EVENT } from '@/lib/theme';
import { skyMinuteFor } from '@/lib/time-of-day';

const LABEL = {
  sun: 'Tea hills near Sylhet, painted in small dots, with the sun over them',
  moon: 'Tea hills near Sylhet, painted in small dots, under a crescent moon and stars',
};

/**
 * The footer picture. Grows once when it scrolls into view; a click grows it
 * again. The sun (or, at night, the moon) sits where the time of day shown
 * and the visitor's clock put it, and the light on the hills follows. The clock is read only
 * in the browser, after the page has rendered, so the server and the first
 * paint always agree: an empty canvas.
 */
export default function TeaHills() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [body, setBody] = useState<keyof typeof LABEL>('sun');

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) {
      return;
    }
    const pageColor = () => getComputedStyle(canvas).getPropertyValue('--bg');
    let minute = minutesOf(new Date());
    const sky = () => {
      // The time of day the page shows decides the sky. While the clock
      // agrees with it the sun or moon sits at the real minute.
      const time = shownTime();
      const drawn = skyMinuteFor(time, minute);
      setBody(time === 'night' ? 'moon' : 'sun');
      canvas.dataset.minute = String(drawn);
      return skyAt(drawn, time === 'night');
    };
    const hills = mountTeaHills(canvas, {
      background: pageColor(),
      sky: sky(),
      // The clouds over the hills wait for this (see FooterSky).
      onPhase: (phase) => {
        canvas.dataset.hills = phase;
        canvas.dispatchEvent(
          new CustomEvent(HILLS_EVENT, { bubbles: true, detail: phase })
        );
      },
    });
    // The far hills fade into the page colour, and each time of day has its
    // own sky, so a change of time repaints.
    const repaint = () => hills.setScene(pageColor(), sky());
    window.addEventListener(THEME_EVENT, repaint);
    // With reduced motion the picture keeps the hour it was drawn at. Asked
    // on every tick: the setting can change while the page is open.
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const stopClock = everyMinuteInView(canvas, () => {
      if (calm.matches) {
        return;
      }
      const now = minutesOf(new Date());
      minute = now;
      // A chosen time the clock disagrees with keeps its stand-in minute.
      const drawn = skyMinuteFor(shownTime(), now);
      if (String(drawn) !== canvas.dataset.minute) {
        repaint();
      }
    });
    return () => {
      window.removeEventListener(THEME_EVENT, repaint);
      stopClock();
      hills.destroy();
    };
  }, []);

  return (
    <>
      <canvas
        aria-label={LABEL[body]}
        className="relative z-[1] block h-[clamp(280px,27vw,400px)] w-full cursor-pointer"
        data-sky={body}
        ref={ref}
        role="img"
      />
      {/* A click on the picture grows it again; this is the same for a
          keyboard. It shows only while it has focus, and not at all when the
          visitor asked for reduced motion, where nothing grows. */}
      <button
        className="focus-visible:-translate-x-1/2 sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:bottom-5 focus-visible:left-1/2 focus-visible:z-[3] focus-visible:cursor-pointer focus-visible:rounded-md focus-visible:border-0 focus-visible:bg-bg focus-visible:px-2.5 focus-visible:py-1.5 focus-visible:text-[0.8125rem] focus-visible:text-ink motion-reduce:hidden"
        onClick={() => ref.current?.click()}
        type="button"
      >
        Grow the hills again
      </button>
    </>
  );
}
