'use client';

import { type RefObject, useEffect } from 'react';

/**
 * Pointing at a note, or reaching it with the keyboard, underlines the
 * sentence it was taken from. A note carries data-from="block-sentence" and
 * its sentence data-sent with the same value. Only a note that has landed
 * counts. Nothing is hidden behind this: it shows a link that is already
 * there in the order of the page.
 *
 * One listener on the columns and one attribute on one element, so React
 * renders nothing while the pointer moves.
 */
export function useNoteLinks(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = ref.current;
    if (!root) {
      return;
    }
    let linked: Element | null = null;
    const link = (target: EventTarget | null) => {
      const note =
        target instanceof Element
          ? target.closest('[data-from][data-state="f"]')
          : null;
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
