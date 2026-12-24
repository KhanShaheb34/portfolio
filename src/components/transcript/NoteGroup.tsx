import type { ReactNode } from 'react';

/** One labelled group of lines inside the notes panel. */
export default function NoteGroup({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="lab">{label}</h3>
      {children}
    </div>
  );
}
