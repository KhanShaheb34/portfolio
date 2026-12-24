'use client';

import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { watchHomeEntry } from '@/lib/arrival';
import {
  type Clock,
  type Conversation,
  type Snapshot,
  snapshot,
  WITHOUT_SOUND,
} from '@/lib/conversation';
import { clock, useAudioClock } from './useAudioClock';

/**
 * done: everything is on the page.
 * silent: each block plays when it scrolls into view. `starts` holds the
 * second each block started (or will start); null means not yet. A fast
 * scroll ends it: everything is shown at once.
 * listen: the page follows the audio. `time` is the audio position in seconds.
 */
type Play =
  | { mode: 'done' }
  | { mode: 'silent'; starts: (number | null)[] }
  | { mode: 'listen'; playing: boolean; time: number };

/** A start so far in the past that the block is simply finished. */
const FINISHED = Number.NEGATIVE_INFINITY;
const TICK_MS = 100;
/** Keep ticking this long after a block ends, so its last transition runs. */
const SETTLE = 0.3;
const START_DELAY = 0.2;
/** Without a scroll observer, play the blocks in order after this long. */
const FALLBACK_MS = 1500;
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
// On narrow phones a question can be fully visible with only a tenth of
// its answer block on screen. Keep the separate scroll-past threshold.
const START_VISIBLE = 0.1;
const SCROLLED_PAST = 0.2;
/** Moving down this share of a screen within FAST_MS is skimming, not reading. */
const FAST_SCREENS = 0.75;
const FAST_MS = 400;
/** Leaving this many answers behind unfinished means the page is too slow. */
const LEFT_BEHIND = 2;
/** Within this many seconds of the end counts as the end. */
const END_EPS = 0.05;

const prefersCalm = () => window.matchMedia(REDUCED_MOTION).matches;
const neverCalm = () => false;

function watchCalm(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/**
 * With reduced motion nothing is ever hidden: Listen and Replay still move the
 * status and the ruler, but every line and note stays on the page.
 */
function calmed(c: Conversation, timed: Snapshot): Snapshot {
  const { questions, sentences, notes } = snapshot(c, { mode: 'done' });
  return { ...timed, questions, sentences, words: null, notes };
}

/** Queue block `index` behind whatever is still playing. */
function queueBlock(
  starts: (number | null)[],
  index: number,
  lengths: number[],
  firstVisible: number
): (number | null)[] {
  // Once the reader has scrolled past a question, finish its answer and
  // bring the remaining queue forward. Otherwise an offscreen answer can
  // leave the viewport blank for several seconds after skipping the hills.
  let begin = clock();
  const delay =
    firstVisible > 0
      ? Math.max(0, (starts.at(firstVisible) ?? begin) - begin)
      : 0;
  const next = starts.map((start, j) => {
    // One that played to its end keeps its start: FINISHED marks the answers
    // the reader did not wait for.
    if (
      j < firstVisible &&
      start !== null &&
      clock() >= start + (lengths.at(j) ?? 0)
    ) {
      return start;
    }
    if (j < firstVisible || (j < index && start === null)) {
      return FINISHED;
    }
    return start === null ? null : start - delay;
  });
  if (next.at(index) !== null) {
    return next;
  }
  for (const [j, start] of next.entries()) {
    if (j !== index && start !== null && Number.isFinite(start)) {
      begin = Math.max(begin, start + (lengths.at(j) ?? 0));
    }
  }
  return next.map((start, j) => (j === index ? begin : start));
}

function toClock(play: Play, now: number, rate: number): Clock {
  if (play.mode === 'listen') {
    return { mode: 'listen', time: play.time, playing: play.playing };
  }
  if (play.mode === 'silent') {
    return {
      mode: 'silent',
      elapsed: play.starts.map((start) =>
        start === null || now < start ? null : (now - start) * rate
      ),
    };
  }
  return { mode: 'done' };
}

/** True while a silent block is playing or queued to play. */
function isBusy(play: Play, now: number, lengths: number[]): boolean {
  return (
    play.mode === 'silent' &&
    play.starts.some(
      (start, i) =>
        start !== null &&
        Number.isFinite(start) &&
        now < start + (lengths.at(i) ?? 0) + SETTLE
    )
  );
}

/** The recording ends a few seconds after the final note lands. */
function listenLabelOf(play: Play, ended: boolean): string {
  if (play.mode !== 'listen') {
    return 'Listen';
  }
  if (play.playing) {
    return 'Pause';
  }
  return ended ? 'Listen again' : 'Resume';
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
  listenLabel: string;
  onListen: () => void;
  /** True from the first press of Listen until Skip or Replay. */
  listening: boolean;
  /** While listening: where the voice is, in seconds. Otherwise null. */
  position: number | null;
  /** While listening: move the voice. It never starts a paused voice. */
  onSeek: (seconds: number) => void;
  /** Keep silent playback moving when the phone hides the transcript. */
  continueInNotes: () => void;
  /** Ref callbacks for the six blocks, for the scroll observer. */
  blockRefs: ((el: HTMLDivElement | null) => void)[];
  audioRef: RefObject<HTMLAudioElement | null>;
  onAudioError: () => void;
  /** The audio element paused: by us, at its end, or from outside the page. */
  onAudioPause: () => void;
  /** The audio element started: by us, or from outside the page. */
  onAudioPlay: () => void;
};

/** Starts a silent block when it scrolls into view. */
function useBlocksInView(
  active: boolean,
  count: number,
  onBlock: (index: number, firstVisible: number) => void,
  onNothing: () => void
) {
  const els = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (!active) {
      return;
    }
    if (typeof IntersectionObserver === 'undefined') {
      // No way to know what is on screen: play the blocks in order instead.
      const fallback = window.setTimeout(onNothing, FALLBACK_MS);
      return () => window.clearTimeout(fallback);
    }
    // With an observer a block only ever starts on screen. A timer here would
    // play the whole opening below the fold on a short window.
    const blocks = els.current;
    const observer = new IntersectionObserver(
      (entries) => {
        const hits = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => blocks.indexOf(entry.target as HTMLDivElement))
          .filter((index) => index >= 0)
          .sort((a, b) => a - b);
        const firstVisible = blocks.findIndex((el) => {
          if (!el) {
            return false;
          }
          const rect = el.getBoundingClientRect();
          return rect.top >= -rect.height * SCROLLED_PAST;
        });
        for (const index of hits) {
          onBlock(index, firstVisible);
        }
      },
      { threshold: [START_VISIBLE, 1 - SCROLLED_PAST] }
    );
    for (const el of blocks) {
      if (el) {
        observer.observe(el);
      }
    }
    return () => observer.disconnect();
  }, [active, onBlock, onNothing]);

  return useMemo(
    () =>
      Array.from(
        { length: count },
        (_, index) => (el: HTMLDivElement | null) => {
          els.current[index] = el;
        }
      ),
    [count]
  );
}

/** Calls back when the reader moves down the page too fast to be reading it. */
function useFastScroll(active: boolean, onFast: () => void) {
  useEffect(() => {
    if (!active) {
      return;
    }
    // Where the page was at the start of the last FAST_MS, then every place
    // since. The first entry can be older: it is where the page was resting.
    let trail = [{ at: performance.now(), y: window.scrollY }];
    const onScroll = () => {
      const at = performance.now();
      const y = window.scrollY;
      const rest = trail.findLastIndex((place) => place.at <= at - FAST_MS);
      trail = [...trail.slice(Math.max(0, rest)), { at, y }];
      // The highest of them, or a turn back up would hide a fast move down.
      const from = Math.min(...trail.map((place) => place.y));
      if (y - from >= window.innerHeight * FAST_SCREENS) {
        onFast();
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [active, onFast]);
}

export function usePlayback(data: Conversation, arriving: boolean): Playback {
  const [live, setLive] = useState(false);
  const [play, setPlay] = useState<Play>({ mode: 'done' });
  const [now, setNow] = useState(0);
  // The voice gave up and a silent timer is moving the page instead.
  const [voiceless, setVoiceless] = useState(false);
  const audio = useAudioClock(data.duration);
  // The latest state, for handlers that must read it without waiting for a render.
  const current = useRef(play);
  current.current = play;

  const lengths = useMemo(
    () => data.blocks.map((block) => block.silentDuration / data.rate),
    [data]
  );

  useLayoutEffect(
    () =>
      watchHomeEntry((entry) => {
        // The script in <head> gave up waiting and showed the finished page.
        // Kept on the visit, not only read from the marker: effects can
        // reconnect on the same visit, after the marker is gone.
        const root = document.documentElement;
        if (root.hasAttribute('data-convo-late')) {
          root.removeAttribute('data-convo-late');
          entry.playback ??= { mode: 'done' };
        }
        const saved = entry.playback;
        const el = audio.audioRef.current;
        const arrived = clock();
        setLive(true);
        setNow(arrived);
        if (saved?.mode === 'listen') {
          audio.restore(saved.time, saved.timer);
          setPlay({ mode: 'listen', playing: false, time: saved.time });
        } else if (
          saved?.mode === 'done' ||
          prefersCalm() ||
          (!saved && location.hash)
        ) {
          setPlay({ mode: 'done' });
        } else {
          setPlay({
            mode: 'silent',
            starts: data.blocks.map((_, index) => {
              const offset = saved?.offsets.at(index);
              return offset == null ? null : arrived + offset;
            }),
          });
        }
        return () => {
          const was = current.current;
          // React may already have detached the ref. Read the captured element
          // so buffering time never gets mistaken for recorded speech.
          el?.pause();
          if (was.mode === 'listen') {
            const timer = audio.usingTimer();
            const time = timer || !el ? was.time : el.currentTime;
            entry.playback = { mode: 'listen', time, timer };
          } else if (was.mode === 'silent') {
            const left = clock();
            entry.playback = {
              mode: 'silent',
              offsets: was.starts.map((start) =>
                start === null ? null : start - left
              ),
            };
          } else {
            entry.playback = was;
          }
        };
      }),
    [data, audio.audioRef, audio.restore, audio.usingTimer]
  );

  /** Keep started blocks on their clock and queue the rest in order. */
  const sequence = useCallback(
    (existing?: (number | null)[]) => {
      let next = clock() + START_DELAY;
      return lengths.map((length, index) => {
        const start = existing?.at(index) ?? next;
        next = Math.max(next, start + length);
        return start;
      });
    },
    [lengths]
  );

  // The hidden transcript no longer triggers the scroll observer on phones.
  // Leave a paused or playing recording on its own clock.
  const continueInNotes = useCallback(() => {
    setNow(clock());
    setPlay((prev) =>
      prev.mode === 'silent'
        ? { mode: 'silent', starts: sequence(prev.starts) }
        : prev
    );
  }, [sequence]);

  const playAll = useCallback(() => {
    audio.stop();
    setNow(clock());
    setPlay({ mode: 'silent', starts: sequence() });
  }, [audio.stop, sequence]);

  const finish = useCallback(() => {
    audio.stop();
    setPlay({ mode: 'done' });
  }, [audio.stop]);

  const startBlock = useCallback(
    (index: number, firstVisible: number) => {
      setNow(clock());
      setPlay((prev) => {
        if (
          prev.mode !== 'silent' ||
          (prev.starts.at(index) !== null && firstVisible <= 0)
        ) {
          return prev;
        }
        const starts = queueBlock(prev.starts, index, lengths, firstVisible);
        const skipped = starts.filter((start) => start === FINISHED).length;
        return skipped >= LEFT_BEHIND
          ? { mode: 'done' }
          : { mode: 'silent', starts };
      });
    },
    [lengths]
  );

  const playIfIdle = useCallback(() => {
    setNow(clock());
    setPlay((prev) =>
      prev.mode === 'silent' && prev.starts.every((start) => start === null)
        ? { mode: 'silent', starts: sequence() }
        : prev
    );
  }, [sequence]);

  const blockRefs = useBlocksInView(
    play.mode === 'silent' && !arriving,
    data.blocks.length,
    startBlock,
    playIfIdle
  );

  // Also while the hills are up: the scroll that ends them may be a fast one.
  useFastScroll(play.mode === 'silent', finish);

  /** Has the recording played to its end? */
  const endedAt = useCallback(
    (state: Play) =>
      state.mode === 'listen' && state.time >= audio.length() - END_EPS,
    [audio.length]
  );

  /** Listen, then Pause, then Resume; after the end, Listen again. */
  const toggleListen = useCallback(() => {
    const was = current.current;
    if (was.mode !== 'listen' || endedAt(was)) {
      audio.begin();
      setVoiceless(false);
      setPlay({ mode: 'listen', playing: true, time: 0 });
    } else if (was.playing) {
      setPlay({ mode: 'listen', playing: false, time: audio.pause() });
    } else {
      setPlay({ mode: 'listen', playing: true, time: audio.resume() });
    }
  }, [audio.begin, endedAt, audio.pause, audio.resume]);

  // Moving along the ruler. Only in Listen mode, so only after Listen was
  // pressed; a paused voice stays paused at the new place.
  const onSeek = useCallback(
    (seconds: number) => {
      const was = current.current;
      if (was.mode !== 'listen') {
        return;
      }
      const at = audio.seek(seconds);
      setPlay({ mode: 'listen', playing: was.playing, time: at });
    },
    [audio.seek]
  );

  // The voice stopped without the Pause button: it reached its end, or a media
  // key, a phone call or another tab paused it. Show what is true.
  const onAudioPause = useCallback(() => {
    const was = current.current;
    if (audio.usingTimer() || was.mode !== 'listen' || !was.playing) {
      return;
    }
    const el = audio.audioRef.current;
    const over = Boolean(
      el && (el.ended || el.currentTime >= audio.length() - END_EPS)
    );
    const at = over ? audio.finish() : audio.pause();
    setPlay((prev) =>
      prev.mode === 'listen' && prev.playing
        ? { mode: 'listen', playing: false, time: at }
        : prev
    );
  }, [
    audio.usingTimer,
    audio.audioRef,
    audio.length,
    audio.finish,
    audio.pause,
  ]);

  // The voice started without the Listen button (a media key): follow it.
  const onAudioPlay = useCallback(() => {
    const was = current.current;
    if (audio.usingTimer() || (was.mode === 'listen' && was.playing)) {
      return;
    }
    setPlay({ mode: 'listen', playing: true, time: audio.follow() });
  }, [audio.usingTimer, audio.follow]);

  const busy = isBusy(play, now, lengths);
  const speaking = play.mode === 'listen' && play.playing;

  // Silent playback: re-render ten times a second while something moves.
  useEffect(() => {
    if (!busy) {
      return;
    }
    const id = window.setInterval(() => setNow(clock()), TICK_MS);
    return () => window.clearInterval(id);
  }, [busy]);

  // Listen: follow the audio's clock, and stop at its end.
  useEffect(() => {
    if (!speaking) {
      return;
    }
    const id = window.setInterval(() => {
      const time = audio.time(true);
      setVoiceless(audio.usingTimer());
      const over = time >= audio.length() - END_EPS;
      const at = over ? audio.finish() : time;
      setPlay((prev) =>
        prev.mode === 'listen' && prev.playing
          ? { mode: 'listen', playing: !over, time: at }
          : prev
      );
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [speaking, audio.time, audio.length, audio.finish, audio.usingTimer]);

  const calm = useSyncExternalStore(watchCalm, prefersCalm, neverCalm);
  const timed = snapshot(data, toClock(play, now, data.rate));
  const snap = calm ? calmed(data, timed) : timed;

  // Silent playback reached the end: the page is finished from here on.
  const played = play.mode === 'silent' && snap.done;
  useEffect(() => {
    if (played) {
      finish();
    }
  }, [played, finish]);

  const stoppedStatus = endedAt(play) ? 'Noted' : 'Paused';
  const speakingStatus = voiceless ? WITHOUT_SOUND : 'Speaking';
  return {
    live,
    snap,
    status: speaking ? speakingStatus : stoppedStatus,
    moving: busy || speaking,
    actLabel: snap.done ? 'Replay' : 'Skip to notes',
    onAct: snap.done ? playAll : finish,
    listenLabel: listenLabelOf(play, endedAt(play)),
    onListen: toggleListen,
    listening: play.mode === 'listen',
    position: play.mode === 'listen' ? play.time : null,
    onSeek,
    continueInNotes,
    blockRefs,
    audioRef: audio.audioRef,
    onAudioError: audio.markFailed,
    onAudioPause,
    onAudioPlay,
  };
}
