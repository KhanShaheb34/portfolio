import type { ReactNode } from 'react';

/** The right column: the notes the conversation turned into. */
export default function NotesPanel({
  title = 'Notes',
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex min-w-0 max-w-[400px] flex-[1_1_320px] flex-col gap-[22px] rounded-[14px] bg-panel p-8 phone:p-6 text-[0.9688rem] leading-[1.55]">
      <h2 className="m-0 font-semibold text-xl leading-7">{title}</h2>
      {children}
    </section>
  );
}
