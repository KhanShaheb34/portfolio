import type { ReactNode } from 'react';

/** The left column: what was said. */
export default function Transcript({ children }: { children: ReactNode }) {
  return (
    <section className="flex min-w-0 max-w-[660px] flex-[1_1_520px] flex-col gap-11">
      {children}
    </section>
  );
}
