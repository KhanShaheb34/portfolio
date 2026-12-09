'use client';

import { useEffect, useRef, useState } from 'react';
import { minutesOf } from '@/lib/sky';
import { shownTime, showTime, THEME_EVENT, THEME_KEY } from '@/lib/theme';
import {
  fromStored,
  nextTime,
  type TimeOfDay,
  timeAt,
} from '@/lib/time-of-day';

const NAME: Record<TimeOfDay, string> = {
  morning: 'Morning',
  day: 'Day',
  evening: 'Evening',
  night: 'Night',
};
const MINUTE_MS = 60_000;

/** The visitor's stored choice, or null when there is none or storage is blocked. */
function chosen(): TimeOfDay | null {
  try {
    return fromStored(window.localStorage.getItem(THEME_KEY));
  } catch {
    return null;
  }
}

/**
 * Switches the site between four times of day: morning, day, evening, night.
 * Until the visitor presses it the page follows their clock; after that the
 * choice is stored and applied before the first paint (see theme.ts).
 */
export default function ThemeToggle() {
  // The server cannot know the time; the real one arrives after mount.
  const [time, setTime] = useState<TimeOfDay>('day');
  // Set by a press of the button. It keeps the choice for as long as the page
  // is open even when storage is blocked and nothing can be read back.
  const picked = useRef(false);

  useEffect(() => {
    const sync = () => setTime(shownTime());
    sync();
    window.addEventListener(THEME_EVENT, sync);
    // With no choice made, keep following the clock while the page stays open.
    const clock = window.setInterval(() => {
      if (!(picked.current || chosen() || document.hidden)) {
        showTime(timeAt(minutesOf(new Date())));
      }
    }, MINUTE_MS);
    return () => {
      window.removeEventListener(THEME_EVENT, sync);
      window.clearInterval(clock);
    };
  }, []);

  const next = nextTime(time);

  const toggle = () => {
    const to = nextTime(shownTime());
    picked.current = true;
    try {
      window.localStorage.setItem(THEME_KEY, to);
    } catch {
      // Storage is blocked: the choice lasts for this page only.
    }
    showTime(to);
  };

  return (
    <button
      aria-label={`${NAME[time]} look. Switch to ${NAME[next].toLowerCase()}`}
      className="-mr-3 inline-flex size-11 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-ink"
      data-time-toggle={time}
      onClick={toggle}
      type="button"
    >
      <svg
        aria-hidden="true"
        fill="none"
        height="20"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
        viewBox="0 0 20 20"
        width="20"
      >
        <TimeIcon time={time} />
      </svg>
    </button>
  );
}

/** Morning: a sun rising over a line. Day: a full sun. Evening: a sun going down. Night: a crescent. */
function TimeIcon({ time }: { time: TimeOfDay }) {
  if (time === 'night') {
    return <path d="M15.5 12.2A6.3 6.3 0 017.8 4.5a6.3 6.3 0 107.7 7.7z" />;
  }
  if (time === 'day') {
    return (
      <>
        <circle cx="10" cy="10" r="3.4" />
        <path d="M10 2.5v1.8M10 15.7v1.8M2.5 10h1.8M15.7 10h1.8M4.7 4.7l1.3 1.3M14 14l1.3 1.3M4.7 15.3L6 14M14 6l1.3-1.3" />
      </>
    );
  }
  // A half sun on the horizon, with an arrow up for morning and down for evening.
  return (
    <>
      <path d="M2.5 14.5h15M5.5 17.5h9" />
      <path d="M6.2 14.5a3.8 3.8 0 017.6 0" />
      <path d="M4 10.2l1.2.7M16 10.2l-1.2.7" />
      <path
        d={
          time === 'morning'
            ? 'M10 7.5v-5M8 4.5l2-2 2 2'
            : 'M10 2.5v5M8 5.5l2 2 2-2'
        }
      />
    </>
  );
}
