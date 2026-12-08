'use client';

import { useEffect, useRef } from 'react';
import { mountTeaHills } from '@/lib/tea-hills';
import { THEME_EVENT } from '@/lib/theme';

/** The footer picture. Grows once when it scrolls into view; a click grows it again. */
export default function TeaHills() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) {
      return;
    }
    const pageColor = () => getComputedStyle(canvas).getPropertyValue('--bg');
    const hills = mountTeaHills(canvas, { background: pageColor() });
    // The far hills fade into the page colour, so a theme change repaints them.
    const onTheme = () => hills.setBackground(pageColor());
    window.addEventListener(THEME_EVENT, onTheme);
    return () => {
      window.removeEventListener(THEME_EVENT, onTheme);
      hills.destroy();
    };
  }, []);

  return (
    <canvas
      aria-label="Tea hills near Sylhet, painted in small dots, with a low sun"
      className="block h-[clamp(280px,27vw,400px)] w-full cursor-pointer"
      ref={ref}
      role="img"
    />
  );
}
