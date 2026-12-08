'use client';

import { useEffect, useState } from 'react';
import { THEME_EVENT, THEME_KEY } from '@/lib/theme';

export default function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
  }, []);

  const toggle = () => {
    const next = !document.documentElement.classList.contains('dark');
    document.documentElement.classList.toggle('dark', next);
    setDark(next);
    try {
      window.localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
    } catch {
      // Storage is blocked: the choice lasts for this page only.
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  return (
    <button
      aria-label={
        dark ? 'Switch to the light theme' : 'Switch to the dark theme'
      }
      className="-mr-3 inline-flex size-11 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-ink"
      onClick={toggle}
      type="button"
    >
      <svg aria-hidden="true" height="18" viewBox="0 0 18 18" width="18">
        <circle
          cx="9"
          cy="9"
          fill="none"
          r="6.25"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path d="M9 2.75a6.25 6.25 0 010 12.5z" fill="currentColor" />
      </svg>
    </button>
  );
}
