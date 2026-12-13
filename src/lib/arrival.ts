export type Tab = 'transcript' | 'notes';

/** Silent start times are relative to departure. A negative offset means
 * that block has already started, a positive one is still queued. */
type SavedPlayback =
  | { mode: 'done' }
  | { mode: 'silent'; offsets: (number | null)[] }
  | { mode: 'listen'; time: number; timer: boolean };

type HomeEntry = {
  tab: Tab;
  playback?: SavedPlayback;
};

const visits = new Map<string, HomeEntry>();

function entryKey(): string {
  const { navigation } = window as Window & {
    navigation?: { currentEntry: NavigationHistoryEntry | null };
  };
  const key = navigation?.currentEntry?.key;
  if (key) {
    return key;
  }
  // Older browsers have no Navigation API. Keep Next's state intact and
  // attach only an identifier, never the conversation itself.
  if (history.state?.homeEntry) {
    return history.state.homeEntry;
  }
  const id = `${performance.timeOrigin}-${visits.size}`;
  history.replaceState({ ...history.state, homeEntry: id }, '');
  return id;
}

/** Next can reuse one component for several visits. Capture this object on
 * arrival, since the active history key may already have changed by cleanup. */
export function homeEntry(): HomeEntry {
  const key = entryKey();
  const saved = visits.get(key);
  if (saved) {
    return saved;
  }
  const entry: HomeEntry = {
    tab: location.hash === '#notes' ? 'notes' : 'transcript',
  };
  // A full document return has no in-memory progress to restore.
  const root = document.documentElement;
  if (root.hasAttribute('data-home-return')) {
    delete root.dataset.homeReturn;
    entry.playback = { mode: 'done' };
  }
  visits.set(key, entry);
  return entry;
}

/** Next reconnects layout effects when the page becomes visible. A fragment
 * change within Home creates a history entry without reconnecting them. */
export function watchHomeEntry(enter: (entry: HomeEntry) => () => void) {
  let entry = homeEntry();
  let leave = enter(entry);
  const onHashChange = () => {
    if (location.pathname !== '/') {
      return;
    }
    const next = homeEntry();
    if (next !== entry) {
      leave();
      entry = next;
      leave = enter(next);
    }
  };
  window.addEventListener('hashchange', onHashChange);
  return () => {
    window.removeEventListener('hashchange', onHashChange);
    // Strict Mode reconnects effects on the same visit before the first
    // state update. Don't save the server-rendered, finished page over it.
    if (location.pathname !== '/' || entry !== homeEntry()) {
      leave();
    }
  };
}
