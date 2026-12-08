'use client';

import { useEffect, useRef, useState } from 'react';
import { minutesOf, skyAt } from '@/lib/sky';
import { everyMinuteInView } from '@/lib/sky-clock';
import { mountTeaHills } from '@/lib/tea-hills';
import { THEME_EVENT } from '@/lib/theme';

const LABEL = {
  sun: 'Tea hills near Sylhet, painted in small dots, with the sun over them',
  moon: 'Tea hills near Sylhet, painted in small dots, under a crescent moon and stars',
};

/**
 * The footer picture. Grows once when it scrolls into view; a click grows it
 * again. The sun (or, in the dark theme, the moon) sits where the visitor's
 * clock puts it, and the light on the hills follows. The clock is read only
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
      const dark = document.documentElement.classList.contains('dark');
      setBody(dark ? 'moon' : 'sun');
      canvas.dataset.minute = String(minute);
      return skyAt(minute, dark);
    };
    const hills = mountTeaHills(canvas, {
      background: pageColor(),
      sky: sky(),
    });
    // The far hills fade into the page colour, and the dark theme swaps the
    // sun for the moon, so a theme change repaints.
    const repaint = () => hills.setScene(pageColor(), sky());
    window.addEventListener(THEME_EVENT, repaint);
    // With reduced motion the picture keeps the hour it was drawn at.
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stopClock = still
      ? null
      : everyMinuteInView(canvas, () => {
          const now = minutesOf(new Date());
          if (now !== minute) {
            minute = now;
            repaint();
          }
        });
    return () => {
      window.removeEventListener(THEME_EVENT, repaint);
      stopClock?.();
      hills.destroy();
    };
  }, []);

  return (
    <canvas
      aria-label={LABEL[body]}
      className="block h-[clamp(280px,27vw,400px)] w-full cursor-pointer"
      data-sky={body}
      ref={ref}
      role="img"
    />
  );
}
