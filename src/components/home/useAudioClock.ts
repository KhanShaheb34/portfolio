'use client';

import { type RefObject, useCallback, useEffect, useRef } from 'react';

/** Audio that is "playing" but still at zero after this long has failed. */
const STALL = 2.5;
const MS = 1000;

export const clock = () => performance.now() / MS;

type State = {
  /** Position when playback last started or resumed. */
  base: number;
  /** Clock reading at that moment. */
  startedAt: number;
  /** The audio could not load or play: a plain timer stands in for it. */
  failed: boolean;
};

export type AudioClock = {
  audioRef: RefObject<HTMLAudioElement | null>;
  /** For the audio element's error event. */
  markFailed: () => void;
  /** The audio's length, or `fallback` seconds when there is no usable audio. */
  length: () => number;
  /** Where the voice is now, in seconds. */
  time: (playing: boolean) => number;
  /** Play from the beginning. */
  begin: () => void;
  /** Pause and return the position. */
  pause: () => number;
  /** Play on from where it was paused. Returns that position. */
  resume: () => number;
  /** Pause and forget the position. */
  stop: () => void;
  /** Pin the position to the end. */
  finish: () => number;
};

/**
 * The clock behind Listen mode: the audio element's position while it plays,
 * and a wall-clock timer of the same length if it cannot load or play.
 */
export function useAudioClock(fallback: number): AudioClock {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const state = useRef<State>({ base: 0, startedAt: 0, failed: false });

  const markFailed = useCallback(() => {
    state.current.failed = true;
  }, []);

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
        const stalled =
          playing && position === 0 && clock() - s.startedAt > STALL;
        if (!stalled) {
          return position;
        }
        s.failed = true;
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
        audio.play().catch(markFailed);
      } catch {
        markFailed();
      }
    },
    [markFailed]
  );

  const begin = useCallback(() => {
    // A new attempt: an earlier failure may have been a dropped connection.
    state.current = { base: 0, startedAt: clock(), failed: false };
    play(true);
  }, [play]);

  const pause = useCallback(() => {
    state.current.base = time(true);
    audioRef.current?.pause();
    return state.current.base;
  }, [time]);

  const resume = useCallback(() => {
    state.current.startedAt = clock();
    play(false);
    return state.current.base;
  }, [play]);

  const stop = useCallback(() => {
    audioRef.current?.pause();
    state.current.base = 0;
  }, []);

  const finish = useCallback(() => {
    state.current.base = length();
    return state.current.base;
  }, [length]);

  // Leaving the page stops the voice.
  useEffect(() => {
    const audio = audioRef.current;
    return () => audio?.pause();
  }, []);

  return {
    audioRef,
    markFailed,
    length,
    time,
    begin,
    pause,
    resume,
    stop,
    finish,
  };
}
