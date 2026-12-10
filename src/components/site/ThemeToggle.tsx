'use client';

import { useEffect, useRef, useState } from 'react';
import { minutesOf } from '@/lib/sky';
import {
  DARK_SYSTEM,
  shownTime,
  showTime,
  THEME_EVENT,
  THEME_KEY,
} from '@/lib/theme';
import {
  fromStored,
  lookFor,
  nextTime,
  TIMES,
  type TimeOfDay,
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

/** The look with no choice made: night for a dark system, else by the clock. */
function unchosen(): TimeOfDay {
  return lookFor(
    null,
    window.matchMedia(DARK_SYSTEM).matches,
    minutesOf(new Date())
  );
}

/**
 * Switches the site between four times of day: morning, day, evening, night.
 * Until the visitor presses it the page follows their system and clock; after
 * that the choice is stored and applied before the first paint (see theme.ts).
 * Cycling round to the look they would get anyway forgets the choice, so the
 * page follows again.
 */
export default function ThemeToggle() {
  // The server cannot know the time; the real one arrives after mount. Until
  // then the styles pick the icon from <html data-time>, so nothing flashes.
  const [time, setTime] = useState<TimeOfDay | null>(null);
  const [following, setFollowing] = useState(true);
  // Set by a press of the button. It keeps the choice for as long as the page
  // is open even when storage is blocked and nothing can be read back.
  const picked = useRef(false);

  useEffect(() => {
    const sync = () => setTime(shownTime());
    sync();
    setFollowing(!chosen());
    window.addEventListener(THEME_EVENT, sync);
    // With no choice made, keep up with the clock and the system setting.
    const follow = () => {
      if (!(picked.current || chosen() || document.hidden)) {
        showTime(unchosen());
      }
    };
    const clock = window.setInterval(follow, MINUTE_MS);
    // A tab that was hidden missed its checks: catch up as it comes back.
    document.addEventListener('visibilitychange', follow);
    const system = window.matchMedia(DARK_SYSTEM);
    system.addEventListener('change', follow);
    return () => {
      window.removeEventListener(THEME_EVENT, sync);
      window.clearInterval(clock);
      document.removeEventListener('visibilitychange', follow);
      system.removeEventListener('change', follow);
    };
  }, []);

  const toggle = () => {
    const to = nextTime(shownTime());
    // Back on the look they would get anyway: follow again, keep nothing.
    const back = to === unchosen();
    picked.current = !back;
    setFollowing(back);
    try {
      if (back) {
        window.localStorage.removeItem(THEME_KEY);
      } else {
        window.localStorage.setItem(THEME_KEY, to);
      }
    } catch {
      // Storage is blocked: the choice lasts for this page only.
    }
    showTime(to);
  };

  const label = time
    ? `${NAME[time]} look. Switch to ${NAME[nextTime(time)].toLowerCase()}`
    : 'Change the look of the site';

  return (
    <button
      aria-label={label}
      className="-mr-3 inline-flex size-11 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-ink"
      data-following={following}
      data-time-toggle={time ?? undefined}
      onClick={toggle}
      title={following ? 'Following your clock' : 'Your choice'}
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
        {/* All four are served; globals.css shows the one for <html data-time>. */}
        {TIMES.map((icon) => (
          <g data-time-icon={icon} key={icon}>
            <TimeIcon time={icon} />
          </g>
        ))}
      </svg>
    </button>
  );
}

/** Morning: a sun rising with rays. Day: a full sun. Evening: a sun sinking over water. Night: a crescent. */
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
  // Morning: the sun half up over the horizon, its rays out. Evening: the
  // sun sinking behind a higher horizon, no rays, its light on the water
  // below. Two different outlines, not one drawing with an arrow flipped.
  if (time === 'morning') {
    return (
      <>
        <path d="M2.5 14.5h15M6 17.5h8" />
        <path d="M6.2 14.5a3.8 3.8 0 017.6 0" />
        <path d="M10 5.2v2.3M4.2 8.7l1.7 1.7M15.8 8.7l-1.7 1.7M2.6 12.2h1.6M15.8 12.2h1.6" />
      </>
    );
  }
  return (
    <>
      <path d="M2.5 10.5h15" />
      <path d="M6.8 10.5a3.2 3.2 0 016.4 0" />
      <path d="M5 13.5h10M7 16.5h6" />
    </>
  );
}
