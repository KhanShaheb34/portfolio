/**
 * Whether the home page was reached with Back or Forward. A visitor coming
 * back lands where they were: no opening, no restart, their scroll kept.
 *
 * Every history entry has a key that stays the same however often the
 * visitor returns to it. An entry the home page has already been shown on is
 * a return; a link or a typed address makes a new entry, and a new visit.
 * Next shows the page again before popstate fires, so the event is no help.
 */
type Entries = { currentEntry?: { key: string } | null };

function entryKey(): string | null {
  const { navigation } = window as unknown as { navigation?: Entries };
  return navigation?.currentEntry?.key ?? null;
}

/** A page loaded afresh with Back or Forward, from another site or a reload. */
function loadedFromHistory(): boolean {
  const [entry] = performance.getEntriesByType('navigation');
  return (
    (entry as PerformanceNavigationTiming | undefined)?.type === 'back_forward'
  );
}

const shownOn = new Set<string>();
let loaded = false;
/** The answer for the arrival under way, shared by everything that asks. */
let answer: boolean | null = null;

export function cameBack(): boolean {
  if (answer !== null) {
    return answer;
  }
  const key = entryKey();
  const first = !loaded;
  loaded = true;
  answer = first ? loadedFromHistory() : key !== null && shownOn.has(key);
  if (key !== null) {
    shownOn.add(key);
  }
  return answer;
}

/** Leaving the page: the next arrival is judged afresh. */
export function leftHome(): void {
  answer = null;
}
