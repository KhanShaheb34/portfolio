import { useEffect } from 'react';

/** While a panel is open: Escape and a click or focus elsewhere close it. */
export function useDismiss(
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
