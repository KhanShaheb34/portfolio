'use client';

import { useEffect, useRef } from 'react';
import { THEME_EVENT } from '@/lib/theme';

const MERMAID_ID_PREFIX = 'mermaid-';
const MERMAID_ID_RADIX = 36;
const MERMAID_ID_SLICE_START = 2;
const MERMAID_ID_SLICE_END = 9;

// Series colours for pie and git diagrams, readable on both themes.
const PEACH = '#ee8155';
const BLUE = '#3b82a6';
const VIOLET = '#8b6fc0';
const GREEN = '#4f9d69';
const PINK = '#c9638f';
const GOLD = '#b8922b';
const RUST = '#c4513f';
const SERIES = [PEACH, BLUE, VIOLET, GREEN, PINK, GOLD, RUST];

/** Builds the diagram theme from the page's current colour variables. */
function themeConfig() {
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string) => styles.getPropertyValue(name).trim();
  const bg = read('--bg');
  const ink = read('--ink');
  const panel = read('--panel');
  const acc = read('--acc');
  const muted = read('--muted');

  return {
    startOnLoad: false,
    theme: 'base',
    securityLevel: 'strict',
    themeVariables: {
      background: 'transparent',
      primaryColor: panel,
      primaryTextColor: ink,
      primaryBorderColor: muted,
      secondaryColor: bg,
      secondaryTextColor: ink,
      secondaryBorderColor: muted,
      tertiaryColor: panel,
      tertiaryTextColor: ink,
      tertiaryBorderColor: muted,
      lineColor: muted,
      textColor: ink,
      nodeTextColor: ink,
      mainBkg: panel,
      fontFamily: 'var(--font-instrument), system-ui, sans-serif',
      edgeLabelBackground: bg,
      clusterBkg: bg,
      clusterBorder: muted,
      actorBkg: panel,
      actorBorder: muted,
      actorTextColor: ink,
      signalColor: ink,
      signalTextColor: ink,
      noteBkgColor: bg,
      noteBorderColor: acc,
      noteTextColor: ink,
      attributeBackgroundColorOdd: bg,
      attributeBackgroundColorEven: panel,
      colorScale: SERIES,
      pie1: PEACH,
      pie2: BLUE,
      pie3: VIOLET,
      pie4: GREEN,
      pie5: PINK,
      pie6: GOLD,
      pie7: RUST,
      git0: PEACH,
      git1: BLUE,
      git2: VIOLET,
      git3: GREEN,
      gitBranchLabelColor: ink,
      gitBranchLabelBackground: panel,
      gitInv0: panel,
      gitLabelColor: ink,
    },
    themeCSS: `
      .er-diagram rect.er-entityBox,
      .er-diagram rect.er-entityLabel,
      .er-diagram rect.er-entityAttribute,
      .er-diagram rect.er-relationshipLabel {
        fill: ${panel} !important;
        stroke: ${muted} !important;
      }
      .er-diagram text,
      .pieTitle,
      .pieLabel,
      .label text,
      .slice text,
      .gitLabel text,
      .commitLabel {
        fill: ${ink} !important;
      }
      .er-diagram line,
      .er-diagram path {
        stroke: ${muted} !important;
      }
      .erDiagram .row-rect-odd path {
        fill: ${bg} !important;
      }
      .erDiagram .row-rect-even path {
        fill: ${panel} !important;
      }
      .pieSection path {
        stroke: ${bg};
        stroke-width: 2px;
      }
      .gitLabel rect {
        fill: ${panel};
        stroke: ${muted};
      }
    `,
  } as const;
}

type MermaidProps = {
  chart: string;
  className?: string;
};

const Mermaid = ({ chart, className = '' }: MermaidProps) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;

    const draw = () => {
      const target = ref.current;
      if (!target) {
        return;
      }
      const randomValue = Math.random().toString(MERMAID_ID_RADIX);
      const randomSegment = randomValue.slice(
        MERMAID_ID_SLICE_START,
        MERMAID_ID_SLICE_END
      );
      const id = `${MERMAID_ID_PREFIX}${randomSegment}`;

      // The engine is large, so it is fetched only where a diagram is drawn.
      import('mermaid')
        .then(({ default: mermaid }) => {
          mermaid.initialize(themeConfig());
          return mermaid.render(id, chart);
        })
        .then(({ svg }) => {
          if (ref.current && !cancelled) {
            ref.current.innerHTML = svg;
          }
        })
        .catch((error) => {
          if (ref.current && !cancelled) {
            ref.current.innerHTML = '';
            const errorElement = document.createElement('pre');
            errorElement.textContent = `Error rendering diagram: ${error.message}`;
            ref.current.appendChild(errorElement);
          }
        });
    };

    draw();
    // Redraw in the new colours when the visitor switches theme.
    window.addEventListener(THEME_EVENT, draw);

    return () => {
      cancelled = true;
      window.removeEventListener(THEME_EVENT, draw);
    };
  }, [chart]);

  return (
    <div
      className={`mermaid-container mt-[18px] flex justify-center overflow-x-auto ${className}`}
      ref={ref}
    />
  );
};

export default Mermaid;
