/**
 * The four looks of the site. Night is the dark theme; morning, day and
 * evening are light themes with slightly different page colours (globals.css).
 * On a first visit a dark system gets night and anyone else gets what their
 * clock says; the header button then cycles through them and the choice is
 * stored. Cycling back to the look they would get anyway forgets the choice.
 */

export const TIMES = ['morning', 'day', 'evening', 'night'] as const;
export type TimeOfDay = (typeof TIMES)[number];

const HOUR = 60;
/** The minute each time starts at. Night runs from 19:00 round to 05:00. */
export const STARTS = {
  morning: 5 * HOUR,
  day: 10 * HOUR,
  evening: 16 * HOUR,
  night: 19 * HOUR,
};

/**
 * The minute the sky is drawn at when the visitor picks a time the clock
 * disagrees with: a low sun at 07:30, a high one at 12:30, a setting one at
 * 17:15, and the moon near the top at 23:00.
 */
const STAND_IN: Record<TimeOfDay, number> = {
  morning: 7 * HOUR + 30,
  day: 12 * HOUR + 30,
  evening: 17 * HOUR + 15,
  night: 23 * HOUR,
};

/** Values an earlier version of the site stored. */
const OLD = new Map<string, TimeOfDay>([
  ['light', 'day'],
  ['dark', 'night'],
]);

/** The time of day at this many minutes past local midnight. */
export function timeAt(minutes: number): TimeOfDay {
  if (minutes >= STARTS.night || minutes < STARTS.morning) {
    return 'night';
  }
  if (minutes >= STARTS.evening) {
    return 'evening';
  }
  return minutes >= STARTS.day ? 'day' : 'morning';
}

/**
 * The look to show: what the visitor chose; failing that night when their
 * system is in dark mode; failing that whatever the clock says.
 * The pre-paint script in theme.ts applies the same order.
 */
export function lookFor(
  stored: TimeOfDay | null,
  prefersDark: boolean,
  minutes: number
): TimeOfDay {
  if (stored) {
    return stored;
  }
  return prefersDark ? 'night' : timeAt(minutes);
}

/** The time the header button switches to. */
export function nextTime(time: TimeOfDay): TimeOfDay {
  return TIMES.at((TIMES.indexOf(time) + 1) % TIMES.length) ?? 'day';
}

/** A stored choice, or null when nothing usable is stored. */
export function fromStored(value: string | null | undefined): TimeOfDay | null {
  if (!value) {
    return null;
  }
  const time = TIMES.find((t) => t === value);
  return time ?? OLD.get(value) ?? null;
}

/** The minute to draw the sky at: the real one if it falls in `time`, else a stand-in. */
export function skyMinuteFor(time: TimeOfDay, clockMinutes: number): number {
  return timeAt(clockMinutes) === time ? clockMinutes : STAND_IN[time];
}
