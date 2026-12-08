import type { ReactNode } from 'react';

/** One entry on a list page: a few sentences on the left, its notes on the right. */
export default function ListRow({
  children,
  notes,
}: {
  children: ReactNode;
  notes: ReactNode;
}) {
  return (
    <article className="flex flex-wrap items-start justify-between gap-x-[88px] gap-y-5">
      <div className="flex min-w-0 max-w-[660px] flex-[1_1_520px] flex-col gap-2.5">
        {children}
      </div>
      <div className="flex min-w-0 max-w-[400px] flex-[1_1_320px] flex-col gap-3.5 rounded-[14px] bg-panel px-6 py-[22px] text-[15px] leading-[1.55]">
        {notes}
      </div>
    </article>
  );
}
