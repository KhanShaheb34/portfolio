import type { ReactNode } from 'react';

/** A note line with a ticked box when it happened, an empty box when it has not. */
export default function CheckLine({
  done,
  children,
}: {
  done: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-2.5">
      <span aria-hidden="true" className={done ? 'ck' : 'bx'} />
      <span>
        <span className="sr-only">{done ? 'Done: ' : 'Not yet: '}</span>
        {children}
      </span>
    </div>
  );
}
