'use client';

import { type RefObject, useCallback, useRef } from 'react';

/** A voice that is neither loading nor moving for this long has failed. */
const STALL = 2.5;
/** A voice that is still loading gets longer: a slow connection is not a failure. */
const LOAD_PATIENCE = 8;
const MS = 1000;
/** HTMLMediaElement.NETWORK_LOADING and HAVE_FUTURE_DATA. */
const NETWORK_LOADING = 2;
const HAVE_FUTURE_DATA = 3;

export const clock = () => performance.now() / MS;

export type State = {
  /** Position when playback last started or resumed. */
  base: number;
  /** Clock reading at that moment. */
  startedAt: number;
  /** The audio could not load or play: a plain timer stands in for it. */
  failed: boolean;
  /** The last position the audio reported, and when it last changed. */
  lastPosition: number;
  movedAt: number;
};

export type AudioClock = {
  audioRef: RefObject<HTMLAudioElement | null>;
  /** For the audio element's error event. */
  markFailed: () => void;
  /** True once the timer has taken over from the audio. */
  usingTimer: () => boolean;
  /** The audio's length, or `fallback` seconds when there is no usable audio. */
  length: () => number;
  /** Where the voice is now, in seconds. */
  time: (playing: boolean) => number;
  /** Restore a visit without starting its audio. */
  restore: (seconds: number, timer: boolean) => void;
  /** Play from the beginning. */
  begin: () => void;
  /** Pause and return the position. */
  pause: () => number;
  /** Play on from where it was paused. Returns that position. */
  resume: () => number;
  /** The audio started again without us (a media key): follow it from here. */
  follow: () => number;
  /**
   * Move to a position, playing or paused. It never starts the voice: a
   * paused voice stays paused there. Returns the position.
   */
  seek: (to: number) => number;
  /** Pause and forget the position. */
  stop: () => void;
  /** Pin the position to the end. */
  finish: () => number;
};

/** Has the playing audio stopped delivering? Also notes when it last moved. */
function hasStalled(audio: HTMLAudioElement, s: State, now: number): boolean {
  const position = audio.currentTime || 0;
  if (position !== s.lastPosition) {
    s.lastPosition = position;
    s.movedAt = now;
    return false;
  }
  const loading =
    audio.networkState === NETWORK_LOADING &&
    audio.readyState < HAVE_FUTURE_DATA;
  return now - s.movedAt > (loading ? LOAD_PATIENCE : STALL);
}

/**
 * Give up on the voice: from `now` a plain timer stands in for it, carrying
 * on from `position`, where the voice had got to. Without that the timer would
 * count from the press of Listen and jump ahead by however long the voice
 * took to load. A second failure changes nothing.
 */
export function handOver(s: State, position: number, now: number): void {
  if (s.failed) {
    return;
  }
  s.failed = true;
  s.base = position;
  s.startedAt = now;
}

/**
 * Move to `to` seconds of a recording `length` long. The timer and the stall
 * check both count from here, so neither reads the jump as time passed or as
 * a voice that stopped. Returns the position, kept inside the recording.
 */
export function moveTo(
  s: State,
  to: number,
  length: number,
  now: number
): number {
  const at = Math.max(0, Math.min(length, to));
  s.base = at;
  s.startedAt = now;
  s.lastPosition = at;
  s.movedAt = now;
  return at;
}

const isAbort = (error: unknown) =>
  error instanceof DOMException && error.name === 'AbortError';

/**
 * The clock behind Listen mode: the audio element's position while it plays,
 * and a wall-clock timer of the same length if it cannot load, cannot play,
 * or stops delivering.
 */
export function useAudioClock(fallback: number): AudioClock {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const state = useRef<State>({
    base: 0,
    startedAt: 0,
    failed: false,
    lastPosition: 0,
    movedAt: 0,
  });

  const markFailed = useCallback(() => {
    const audio = audioRef.current;
    handOver(state.current, audio?.currentTime || 0, clock());
    // Cancelled, so it cannot start up later, out of step with the page.
    audio?.pause();
  }, []);

  const usingTimer = useCallback(() => state.current.failed, []);

  const length = useCallback(() => {
    const audio = audioRef.current;
    const usable =
      audio &&
      !state.current.failed &&
      Number.isFinite(audio.duration) &&
      audio.duration > 0;
    return usable ? audio.duration : fallback;
  }, [fallback]);

  const time = useCallback(
    (playing: boolean) => {
      const s = state.current;
      const audio = audioRef.current;
      if (audio && !s.failed) {
        const position = audio.currentTime || 0;
        if (!(playing && hasStalled(audio, s, clock()))) {
          return position;
        }
        // Give up on the voice. The timer carries on from here, and the audio
        // is cancelled so it cannot start up later, out of step with the page.
        handOver(s, position, clock());
        audio.pause();
      }
      return playing
        ? Math.min(length(), s.base + clock() - s.startedAt)
        : s.base;
    },
    [length]
  );

  const play = useCallback(
    (fromStart: boolean) => {
      const audio = audioRef.current;
      if (!audio || state.current.failed) {
        return;
      }
      try {
        if (fromStart) {
          audio.currentTime = 0;
        }
        // Pausing before the audio has started rejects play(); that is not a failure.
        audio.play().catch((error: unknown) => {
          if (!isAbort(error)) {
            markFailed();
          }
        });
      } catch {
        markFailed();
      }
    },
    [markFailed]
  );

  const begin = useCallback(() => {
    // A new attempt: an earlier failure may have been a dropped connection.
    // An element that failed keeps its error until it is told to load again.
    const audio = audioRef.current;
    if (audio && (state.current.failed || audio.error)) {
      audio.load();
    }
    const now = clock();
    state.current = {
      base: 0,
      startedAt: now,
      failed: false,
      lastPosition: 0,
      movedAt: now,
    };
    play(true);
  }, [play]);

  const pause = useCallback(() => {
    state.current.base = time(true);
    audioRef.current?.pause();
    return state.current.base;
  }, [time]);

  const follow = useCallback(() => {
    const s = state.current;
    const now = clock();
    s.startedAt = now;
    s.movedAt = now;
    if (!s.failed) {
      s.base = audioRef.current?.currentTime ?? s.base;
      s.lastPosition = s.base;
    }
    return s.base;
  }, []);

  const resume = useCallback(() => {
    const at = follow();
    play(false);
    return at;
  }, [follow, play]);

  const seek = useCallback(
    (to: number) => {
      const at = moveTo(state.current, to, length(), clock());
      const audio = audioRef.current;
      if (audio && !state.current.failed && audio.currentTime !== at) {
        audio.currentTime = at;
      }
      return at;
    },
    [length]
  );

  const restore = useCallback(
    (seconds: number, timer: boolean) => {
      state.current.failed = timer;
      seek(seconds);
    },
    [seek]
  );

  const stop = useCallback(() => {
    audioRef.current?.pause();
    state.current.base = 0;
  }, []);

  const finish = useCallback(() => {
    state.current.base = length();
    return state.current.base;
  }, [length]);

  return {
    audioRef,
    markFailed,
    usingTimer,
    length,
    time,
    restore,
    begin,
    pause,
    resume,
    follow,
    seek,
    stop,
    finish,
  };
}
