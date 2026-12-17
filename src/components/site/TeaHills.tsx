'use client';

import { useEffect, useRef, useState } from 'react';
import { playOnHills } from '@/lib/hill-play';
import { minutesOf, skyAt } from '@/lib/sky';
import { everyMinuteInView } from '@/lib/sky-clock';
import {
  HILLS_EVENT,
  mountTeaHills,
  type TeaHills as Picture,
} from '@/lib/tea-hills';
import { chooseTime, nextTime, shownTime, THEME_EVENT } from '@/lib/theme';
import { skyMinuteFor } from '@/lib/time-of-day';

const MIN_TARGET = 44;
const LABEL = {
  sun: 'Tea hills near Sylhet, painted in small dots, with the sun over them',
  moon: 'Tea hills near Sylhet, painted in small dots, under a crescent moon and stars',
};

/**
 * The footer picture. Grows once when it scrolls into view and on replay. The sun (or, at night, the moon) sits where the time of day shown
 * and the visitor's clock put it, and the light on the hills follows. The clock is read only
 * in the browser, after the page has rendered, so the server and the first
 * paint always agree: an empty canvas.
 */
export default function TeaHills({
  chip,
  gutter,
}: {
  chip: string;
  gutter: string;
}) {
  const picture = useRef<Picture | null>(null);
  const light = useRef<HTMLButtonElement>(null);
  const effects = useRef<HTMLCanvasElement>(null);
  const [still, setStill] = useState(false);
  const [next, setNext] = useState('');
  const ref = useRef<HTMLCanvasElement>(null);
  const [body, setBody] = useState<keyof typeof LABEL>('sun');

  useEffect(() => {
    const canvas = ref.current;
    const button = light.current;
    const layer = effects.current;
    if (!(canvas && button && layer)) {
      return;
    }
    const pageColor = () => getComputedStyle(canvas).getPropertyValue('--bg');
    let minute = minutesOf(new Date());
    const sky = () => {
      // The time of day the page shows decides the sky. While the clock
      // agrees with it the sun or moon sits at the real minute.
      const time = shownTime();
      const drawn = skyMinuteFor(time, minute);
      setNext(nextTime());
      setBody(time === 'night' ? 'moon' : 'sun');
      canvas.dataset.minute = String(drawn);
      return skyAt(drawn, time === 'night');
    };
    const hills = mountTeaHills(canvas, {
      background: pageColor(),
      sky: sky(),
      onReady: (scene) => {
        const { x, y, radius } = scene.disc;
        const size = Math.max(MIN_TARGET, radius * 2);
        Object.assign(button.style, {
          left: `${x}px`,
          top: `${y}px`,
          width: `${size}px`,
          height: `${size}px`,
        });
        button.hidden = false;
        return playOnHills(canvas, layer, scene);
      },
      // The clouds over the hills wait for this (see FooterSky).
      onPhase: (phase) => {
        if (phase !== 'grown') {
          button.hidden = true;
        }
        canvas.dataset.hills = phase;
        canvas.dispatchEvent(
          new CustomEvent(HILLS_EVENT, { bubbles: true, detail: phase })
        );
      },
    });
    picture.current = hills;
    // The far hills fade into the page colour, and each time of day has its
    // own sky, so a change of time repaints.
    const repaint = () => hills.setScene(pageColor(), sky());
    window.addEventListener(THEME_EVENT, repaint);
    // With reduced motion the picture keeps the hour it was drawn at. Asked
    // on every tick: the setting can change while the page is open.
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const motion = () => setStill(calm.matches);
    motion();
    calm.addEventListener('change', motion);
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
      calm.removeEventListener('change', motion);
      stopClock();
      hills.destroy();
      picture.current = null;
    };
  }, []);

  return (
    <>
      <canvas
        aria-label={LABEL[body]}
        className="tea-hills relative z-[1] block motion-safe:cursor-pointer motion-safe:[touch-action:pan-y_pinch-zoom]"
        data-sky={body}
        ref={ref}
        role="img"
      />
      <canvas
        className="pointer-events-none absolute inset-0 z-[1] size-full"
        inert
        ref={effects}
        width={0}
      />
      <button
        aria-label={`Switch to ${next}`}
        className="-translate-1/2 absolute z-[2] cursor-pointer rounded-full border-0 bg-transparent hover:ring-1 hover:ring-ink/20"
        hidden
        onClick={() => chooseTime(nextTime())}
        ref={light}
        title={`Switch to ${next}`}
        type="button"
      />
      {still ? (
        <p
          className={`${chip} max-[350px]:hidden`}
          data-chip="right"
          style={{ right: gutter }}
        >
          Tea hills, Sylhet
        </p>
      ) : (
        <button
          aria-label="Grow the hills again"
          className={`${chip} after:-inset-y-2 after:-inset-x-1.5 flex cursor-pointer items-center gap-1.5 border-0 after:absolute hover:text-hover`}
          data-chip="right"
          onClick={() => picture.current?.replay()}
          style={{ right: gutter }}
          type="button"
        >
          <span className="max-[390px]:hidden">Tea hills, Sylhet</span>
          <svg
            aria-hidden="true"
            className="motion-reduce:hidden"
            fill="none"
            height="14"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.4"
            viewBox="0 0 16 16"
            width="14"
          >
            <path d="M2.5 7a5.5 5.5 0 1 1 1.2 4.5M2.5 3.5V7H6" />
          </svg>
        </button>
      )}
    </>
  );
}
