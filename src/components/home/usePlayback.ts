'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  type Clock,
  type Conversation,
  type Snapshot,
  snapshot,
} from '@/lib/conversation';
import { SEEN_KEY } from '@/lib/theme';

/**
 * done: everything is on the page.
 * silent: each block plays when it scrolls into view. `starts` holds the
 * second each block started (or will start); null means not yet.
 */
type Play = { mode: 'done' } | { mode: 'silent'; starts: (number | null)[] };

/** A start so far in the past that the block is simply finished. */
const FINISHED = Number.NEGATIVE_INFINITY;
const MS = 1000;
const TICK_MS = 100;
/** Keep ticking this long after a block ends, so its last transition runs. */
const SETTLE = 0.3;
const START_DELAY = 0.2;
/** If nothing has scrolled into view by now, play the blocks in order. */
const FALLBACK_MS = 1500;
const IN_VIEW = 0.2;

const clock = () => performance.now() / MS;

/** A first visit with motion allowed plays; everyone else gets the finished page. */
function shouldPlay(): boolean {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return false;
  }
  try {
    return !window.localStorage.getItem(SEEN_KEY);
  } catch {
    // Storage is blocked, so "seen" could never be remembered: skip the opening.
    return false;
  }
}

function markSeen() {
  try {
    window.localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Storage is blocked: the visitor gets the opening again next time.
  }
}

export type Playback = {
  /** True once scripts are running on the page. */
  live: boolean;
  snap: Snapshot;
  status: string;
  /** Something is playing right now. */
  moving: boolean;
  actLabel: string;
  onAct: () => void;
  /** Stop the playback and show everything. */
  finish: () => void;
  /** Ref callbacks for the six blocks, for the scroll observer. */
  blockRefs: ((el: HTMLDivElement | null) => void)[];
};

export function usePlayback(data: Conversation): Playback {
  const [live, setLive] = useState(false);
  const [play, setPlay] = useState<Play>({ mode: 'done' });
  const [now, setNow] = useState(0);
  const blockEls = useRef<(HTMLDivElement | null)[]>([]);

  const lengths = useMemo(
    () => data.blocks.map((block) => block.silentDuration / data.rate),
    [data]
  );

  // Before the first paint: take over from the pre-paint gate, and decide
  // whether this visit plays. Layout effect, so nothing flashes finished.
  useLayoutEffect(() => {
    setLive(true);
    if (shouldPlay()) {
      setNow(clock());
      setPlay({ mode: 'silent', starts: data.blocks.map(() => null) });
    }
  }, [data]);

  /** Start times for all six blocks, one after another, from now. */
  const sequence = useCallback(() => {
    let t = clock() + START_DELAY;
    return lengths.map((length) => {
      const start = t;
      t += length;
      return start;
    });
  }, [lengths]);

  const playAll = useCallback(() => {
    setNow(clock());
    setPlay({ mode: 'silent', starts: sequence() });
  }, [sequence]);

  const finish = useCallback(() => {
    markSeen();
    setPlay({ mode: 'done' });
  }, []);

  /** A block scrolled into view: queue it behind whatever is still playing. */
  const startBlock = useCallback(
    (index: number) => {
      setNow(clock());
      setPlay((prev) => {
        if (prev.mode !== 'silent' || prev.starts.at(index) !== null) {
          return prev;
        }
        // Blocks the visitor scrolled past without seeing are simply finished.
        const starts = prev.starts.map((start, j) =>
          j < index && start === null ? FINISHED : start
        );
        let begin = clock();
        for (const [j, start] of starts.entries()) {
          if (j !== index && start !== null && Number.isFinite(start)) {
            begin = Math.max(begin, start + (lengths.at(j) ?? 0));
          }
        }
        return {
          mode: 'silent',
          starts: starts.map((start, j) => (j === index ? begin : start)),
        };
      });
    },
    [lengths]
  );

  const silent = play.mode === 'silent';

  useEffect(() => {
    if (!silent) {
      return;
    }
    const els = blockEls.current;
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            (entries) => {
              const hits = entries
                .filter((entry) => entry.isIntersecting)
                .map((entry) => els.indexOf(entry.target as HTMLDivElement))
                .filter((index) => index >= 0)
                .sort((a, b) => a - b);
              for (const index of hits) {
                startBlock(index);
              }
            },
            { threshold: IN_VIEW }
          );
    for (const el of els) {
      if (el) {
        observer?.observe(el);
      }
    }
    const fallback = window.setTimeout(() => {
      setNow(clock());
      setPlay((prev) =>
        prev.mode === 'silent' && prev.starts.every((s) => s === null)
          ? { mode: 'silent', starts: sequence() }
          : prev
      );
    }, FALLBACK_MS);
    return () => {
      observer?.disconnect();
      window.clearTimeout(fallback);
    };
  }, [silent, startBlock, sequence]);

  const starts = play.mode === 'silent' ? play.starts : null;
  const busy =
    starts?.some(
      (start, i) =>
        start !== null &&
        Number.isFinite(start) &&
        now < start + (lengths.at(i) ?? 0) + SETTLE
    ) ?? false;
  const waiting = starts?.every((start) => start === null) ?? false;

  useEffect(() => {
    if (!busy) {
      return;
    }
    const id = window.setInterval(() => setNow(clock()), TICK_MS);
    return () => window.clearInterval(id);
  }, [busy]);

  const time: Clock = starts
    ? {
        mode: 'silent',
        elapsed: starts.map((start) =>
          start === null || now < start ? null : (now - start) * data.rate
        ),
      }
    : { mode: 'done' };
  const snap = snapshot(data, time);

  // Played to the end: remember it, so the next visit opens finished.
  const played = silent && snap.done;
  useEffect(() => {
    if (played) {
      finish();
    }
  }, [played, finish]);

  const blockRefs = useMemo(
    () =>
      data.blocks.map((_, index) => (el: HTMLDivElement | null) => {
        blockEls.current[index] = el;
      }),
    [data]
  );

  let status = 'Paused';
  if (snap.done) {
    status = 'Noted';
  } else if (busy || waiting) {
    status = 'Listening';
  }

  return {
    live,
    snap,
    status,
    moving: busy,
    actLabel: snap.done ? 'Replay' : 'Skip to notes',
    onAct: snap.done ? playAll : finish,
    finish,
    blockRefs,
  };
}
