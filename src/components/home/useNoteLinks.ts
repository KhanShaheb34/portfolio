'use client';

import { type RefObject, useEffect, useRef } from 'react';

/**
 * Pointing at a note, or reaching it with the keyboard, underlines the
 * sentence it was taken from. A note carries data-from="block-sentence" and
 * its sentence data-sent with the same value.
 *
 * One listener on the columns and one attribute on one element, so React
 * renders nothing while the pointer moves.
 */
export function useNoteLinks(
  ref: RefObject<HTMLElement | null>,
  shown: boolean[],
  moving: boolean
) {
  const previous = useRef(shown);
  useEffect(() => {
    const before = previous.current;
    previous.current = shown;
    const root = ref.current;
    if (!(root && moving)) {
      return;
    }
    const landed = shown.flatMap((ready, index) =>
      ready && !before.at(index) ? [index] : []
    );
    // Never replay a whole queue when skipping or seeking.
    if (landed.length !== 1) {
      return;
    }
    const target = Array.from(
      root.querySelectorAll(`[data-entry="${landed[0]}"]`)
    ).find((el) => el.getClientRects().length);
    const from = target?.getAttribute('data-from');
    if (!from) {
      return;
    }
    const mark = root.querySelector(`[data-sent="${from}"] mark`);
    if (mark && target) {
      sendDots(root, mark, target);
    }
  }, [ref, shown, moving]);

  useEffect(() => {
    const root = ref.current;
    if (!root) {
      return;
    }
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const clear = () => {
      for (const dot of root.querySelectorAll('[data-ink]')) {
        dot.remove();
      }
      for (const animation of root.getAnimations({ subtree: true })) {
        if (animation.id === 'note-arrival') {
          animation.cancel();
        }
      }
    };
    motion.addEventListener('change', clear);
    window.addEventListener('resize', clear);
    return () => {
      motion.removeEventListener('change', clear);
      window.removeEventListener('resize', clear);
      clear();
    };
  }, [ref]);
  useEffect(() => {
    const root = ref.current;
    if (!root) {
      return;
    }
    let linked: Element | null = null;
    const link = (target: EventTarget | null) => {
      const note =
        target instanceof Element ? target.closest('[data-from]') : null;
      const from = note?.getAttribute('data-from');
      const next = from ? root.querySelector(`[data-sent="${from}"]`) : null;
      if (next === linked) {
        return;
      }
      linked?.removeAttribute('data-linked');
      next?.setAttribute('data-linked', '');
      linked = next;
    };
    const enter = (event: Event) => link(event.target);
    const leave = (event: PointerEvent | FocusEvent) =>
      link(event.relatedTarget);
    root.addEventListener('pointerover', enter);
    root.addEventListener('focusin', enter);
    root.addEventListener('pointerout', leave);
    root.addEventListener('focusout', leave);
    return () => {
      root.removeEventListener('pointerover', enter);
      root.removeEventListener('focusin', enter);
      root.removeEventListener('pointerout', leave);
      root.removeEventListener('focusout', leave);
      linked?.removeAttribute('data-linked');
    };
  }, [ref]);
}

// A small flock of peach dots, measured in the columns' coordinate system so
// scrolling carries the stroke with the words. No canvas or idle frame loop.
const DOTS = 16;
const ARC = 36;
const FLIGHT = 470;
const STAGGER = 12;
const STEPS = 12;
const SPREAD = 14;
const RADIUS = 2;

function sendDots(root: HTMLElement, mark: Element, note: Element) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  const start = mark.getClientRects()[0];
  const end = note.getBoundingClientRect();
  if (
    !start ||
    start.bottom < 0 ||
    start.top > innerHeight ||
    end.top < 0 ||
    end.top > innerHeight
  ) {
    return;
  }
  const origin = root.getBoundingClientRect();
  const x = start.right - origin.left;
  const y = start.bottom - origin.top;
  const dx = end.left - start.right;
  const dy = end.top + SPREAD - start.bottom;
  const points = document.createDocumentFragment();
  for (let i = 0; i < DOTS; i++) {
    const dot = document.createElement('i');
    dot.dataset.ink = '';
    dot.setAttribute('aria-hidden', 'true');
    const radius = RADIUS + Math.sin(i);
    dot.style.cssText = `position:absolute;pointer-events:none;z-index:1;background:var(--acc);border-radius:50%;width:${2 * radius}px;height:${2 * radius}px;left:${x - radius}px;top:${y - radius}px`;
    points.append(dot);
    const drift = SPREAD * Math.sin(i * ARC);
    // Arc through the desktop gutter, or down to the inline note on a phone.
    const curve = Array.from({ length: STEPS + 1 }, (_, step) => {
      const t = step / STEPS;
      const lift = Math.sin(t * Math.PI);
      const bend = lift * (ARC + drift);
      const left = dx * t + (dx > 0 ? 0 : bend);
      const top = dy * t - (dx > 0 ? bend : 0);
      return {
        transform: `translate(${left}px,${top}px) scale(${lift})`,
        opacity: lift,
      };
    });
    const flight = dot.animate(curve, {
      duration: FLIGHT,
      delay: i * STAGGER,
      fill: 'both',
      easing: 'ease-in-out',
    });
    flight.onfinish = () => dot.remove();
  }
  root.append(points);
  note.animate(
    [{ backgroundColor: 'var(--hl)' }, { backgroundColor: 'transparent' }],
    { id: 'note-arrival', duration: FLIGHT, delay: FLIGHT, easing: 'ease-out' }
  );
}
