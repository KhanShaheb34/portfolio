import type { ReactNode } from 'react';
import SiteHeader, { type NavKey } from '@/components/site/SiteHeader';
import { TWO_COLUMNS } from './columns';
import Frame from './Frame';
import Ruler from './Ruler';

type PageShellProps = {
  current?: NavKey;
  /** Mono label above the title, e.g. "Projects / Ramble". */
  label: ReactNode;
  title: string;
  badge?: string;
  lede?: string;
  /** rows: each child is its own two-column row (list pages). */
  layout?: 'columns' | 'rows';
  foot?: ReactNode;
  children: ReactNode;
};

/** Every inner page: header, title block, ruler, transcript and notes, foot. */
export default function PageShell({
  current,
  label,
  title,
  badge,
  lede,
  layout = 'columns',
  foot,
  children,
}: PageShellProps) {
  return (
    <Frame testId="inner-page">
      <SiteHeader current={current} />
      <main className="flex flex-col">
        <p className="lab mt-24 phone:mt-14">{label}</p>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
          <h1 className="m-0 max-w-[760px] text-balance font-medium text-[clamp(1.875rem,3.6vw,3rem)] leading-[1.12] tracking-[-0.02em]">
            {title}
          </h1>
          {badge ? <span className="lab">{badge}</span> : null}
        </div>
        {lede ? (
          <p className="mt-5 mb-0 max-w-[620px] text-pretty text-[1.1875rem] text-muted leading-[1.55]">
            {lede}
          </p>
        ) : null}
        <Ruler className="mt-10" />
        {layout === 'columns' ? (
          <div className={`mt-14 gap-y-14 ${TWO_COLUMNS}`} data-cols>
            {children}
          </div>
        ) : (
          <div className="mt-14 flex flex-col gap-14">{children}</div>
        )}
        {foot}
      </main>
    </Frame>
  );
}
