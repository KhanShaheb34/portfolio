'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { minutesOf } from '@/lib/sky';
import {
  DARK_SYSTEM,
  shownTime,
  showTime,
  THEME_EVENT,
  THEME_KEY,
} from '@/lib/theme';
import { fromStored, lookFor, TIMES, type TimeOfDay } from '@/lib/time-of-day';

const NAME: Record<TimeOfDay, string> = {
  morning: 'Morning',
  day: 'Day',
  evening: 'Evening',
  night: 'Night',
};
const MINUTE_MS = 60_000;
/** The fifth option: no choice of one's own. */
const FOLLOW = 'follow';
type Option = TimeOfDay | typeof FOLLOW;
const OPTIONS: Option[] = [FOLLOW, ...TIMES];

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

/** Keep a choice, or with null forget it. Blocked storage is not an error. */
function store(time: TimeOfDay | null) {
  try {
    if (time) {
      window.localStorage.setItem(THEME_KEY, time);
    } else {
      window.localStorage.removeItem(THEME_KEY);
    }
  } catch {
    // Storage is blocked: the choice lasts for this page only.
  }
}

/** While the picker is open: Escape and a click or focus elsewhere close it. */
function useDismiss(
  open: boolean,
  wrap: { current: HTMLElement | null },
  close: (refocus: boolean) => void
) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const outside = (event: Event) => {
      if (
        event.target instanceof Node &&
        !wrap.current?.contains(event.target)
      ) {
        close(false);
      }
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close(true);
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', key);
    };
  }, [open, wrap, close]);
}

/**
 * The look of the site: four times of day, or following the clock. The
 * button shows the look in force and opens a small list of the five options.
 * Until one of the four is chosen the page follows the visitor's system and
 * clock; a choice is stored and applied before the first paint (see
 * theme.ts), and "Follow the clock" forgets it.
 */
/**
 * Set by a choice. It keeps the choice for as long as the site is open even
 * when storage is blocked and nothing can be read back. Shared by every
 * header: pages kept in the background each have their own button.
 */
const session = { picked: false };

export default function ThemeToggle() {
  // The server cannot know the time; the real one arrives after mount. Until
  // then the styles pick the icon from <html data-time>, so nothing flashes.
  const [time, setTime] = useState<TimeOfDay | null>(null);
  const [following, setFollowing] = useState(true);
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useId();

  useEffect(() => {
    const sync = () => setTime(shownTime());
    sync();
    // A choice made on an earlier page counts even where it could not be stored.
    setFollowing(!(session.picked || chosen()));
    window.addEventListener(THEME_EVENT, sync);
    // With no choice made, keep up with the clock and the system setting.
    const follow = () => {
      if (!(session.picked || chosen() || document.hidden)) {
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

  const close = useRef((refocus: boolean) => {
    setOpen(false);
    if (refocus) {
      button.current?.focus();
    }
  }).current;
  useDismiss(open, wrap, close);

  // Opened: the focus goes to the option in force, so arrows start from it.
  useEffect(() => {
    if (open) {
      wrap.current?.querySelector<HTMLInputElement>('input:checked')?.focus();
    }
  }, [open]);

  const choose = (option: Option) => {
    const follows = option === FOLLOW;
    session.picked = !follows;
    setFollowing(follows);
    store(follows ? null : option);
    showTime(follows ? unchosen() : option);
  };

  const current: Option = following ? FOLLOW : (time ?? FOLLOW);
  const shown = time ? NAME[time].toLowerCase() : '';
  const label = time
    ? `Look of the site: ${shown}${following ? ', following the clock' : ''}`
    : 'Look of the site';

  return (
    <div className="-mr-3 relative" ref={wrap}>
      <button
        aria-controls={panel}
        aria-expanded={open}
        aria-label={label}
        className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-ink"
        data-following={following}
        data-time-toggle={time ?? undefined}
        onClick={() => setOpen((was) => !was)}
        ref={button}
        type="button"
      >
        <LookIcon>
          {/* All four are served; globals.css shows the one for <html data-time>. */}
          {TIMES.map((icon) => (
            <g data-time-icon={icon} key={icon}>
              <TimeIcon time={icon} />
            </g>
          ))}
        </LookIcon>
      </button>
      <fieldset
        className="look-picker absolute top-full right-0 z-10 m-0 mt-1 min-w-[13.5rem] flex-col gap-0.5 rounded-[14px] border border-hair bg-field p-1.5 text-[0.9375rem]"
        hidden={!open}
        id={panel}
      >
        <legend className="sr-only">Look of the site</legend>
        {OPTIONS.map((option) => (
          <label
            className="relative flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-3 hover:bg-panel has-[:checked]:bg-panel has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus)]"
            key={option}
          >
            <input
              checked={current === option}
              className="absolute inset-0 m-0 cursor-pointer appearance-none opacity-0"
              // Its own group: a page kept in the background has a picker too.
              name={`look-${panel}`}
              onChange={() => choose(option)}
              type="radio"
              value={option}
            />
            <LookIcon>
              {option === FOLLOW ? <ClockIcon /> : <TimeIcon time={option} />}
            </LookIcon>
            <span className="flex-1">
              {option === FOLLOW ? 'Follow the clock' : NAME[option]}
            </span>
            <span
              aria-hidden="true"
              className="look-dot size-1.5 rounded-full bg-acc"
            />
          </label>
        ))}
      </fieldset>
    </div>
  );
}

function LookIcon({ children }: { children: React.ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      className="flex-none"
      fill="none"
      height="20"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
      viewBox="0 0 20 20"
      width="20"
    >
      {children}
    </svg>
  );
}

/** Follow the clock: a clock face. */
function ClockIcon() {
  return (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 6v4.2l2.8 1.8" />
    </>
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
