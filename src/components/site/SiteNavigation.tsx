'use client';

import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { useDismiss } from './useDismiss';

export default function SiteNavigation({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const wrap = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) {
      button.current?.focus();
    }
  }, []);
  useDismiss(open, wrap, close);

  // Tell the fallback in <head> that the menu works; see NAV_FALLBACK_SCRIPT.
  // If the fallback row is already showing and a link in it has focus, open
  // the menu first, so the link is not hidden from under the keyboard.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.app = '';
    if (
      root.hasAttribute('data-static') &&
      wrap.current?.contains(document.activeElement) &&
      matchMedia('(max-width: 760px)').matches
    ) {
      setOpen(true);
    } else {
      root.removeAttribute('data-static');
    }
  }, []);
  useEffect(() => {
    if (open) {
      document.documentElement.removeAttribute('data-static');
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const nav = wrap.current;
    const media = matchMedia('(max-width: 760px)');
    const collapse = () => close(false);
    const follow = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('a')) {
        collapse();
      }
    };
    nav?.addEventListener('click', follow);
    media.addEventListener('change', collapse);
    return () => {
      nav?.removeEventListener('click', follow);
      media.removeEventListener('change', collapse);
    };
  }, [close, open]);

  return (
    <nav
      aria-label="Site"
      className="site-nav relative order-2 phone:order-3"
      ref={wrap}
    >
      <button
        aria-controls={panel}
        aria-expanded={open}
        className="hidden"
        onClick={() => setOpen(!open)}
        ref={button}
        type="button"
      >
        Menu
        <svg
          aria-hidden="true"
          fill="none"
          height="12"
          viewBox="0 0 12 12"
          width="12"
        >
          <path
            d="m2 4 4 4 4-4"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
          />
        </svg>
      </button>
      <div className="flex flex-wrap items-center gap-x-7 gap-y-1" id={panel}>
        {children}
      </div>
    </nav>
  );
}
