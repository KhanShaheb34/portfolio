import type { ReactNode } from 'react';
import RichText, { TextLink } from '@/components/transcript/RichText';
import type { Note, NoteGroupName } from '@/lib/conversation';
import { numberWord } from '@/lib/text';

const GROUPS: NoteGroupName[] = [
  'Who',
  'In progress',
  'Writing',
  'Made',
  'Worked at',
  'Reach',
];

type Shown = { index: number; note: Note; shown: boolean };

const stateOf = (shown: boolean) => (shown ? 'f' : 'w');

/** A box that fills and gets its tick when the note lands; an empty one for open items. */
function Box({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className="mt-1 flex-[0_0_16px]"
      height="16"
      viewBox="0 0 16 16"
      width="16"
    >
      <rect
        className={open ? 'nbox-open' : 'nbox'}
        fill="none"
        height="14.5"
        rx="4"
        strokeWidth="1.5"
        width="14.5"
        x="0.75"
        y="0.75"
      />
      {open ? null : (
        <path
          className="ntick"
          d="M4.5 8.3l2.3 2.3 4.7-5"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.6"
        />
      )}
    </svg>
  );
}

export function NoteLine({ note, shown, index }: Shown) {
  const state = stateOf(shown);
  // The sentence this note was taken from; see useNoteLinks.
  const from =
    note.source === null
      ? undefined
      : `${note.after.block}-${note.source ?? note.after.sentence}`;
  if (note.kind === 'link' && note.href) {
    return (
      <p
        className="m-0 ml-[26px]"
        data-entry={index}
        data-from={from}
        data-note
        data-state={state}
      >
        <TextLink href={note.href}>{note.text}</TextLink>
      </p>
    );
  }
  if (note.kind === 'text') {
    return (
      <p
        className="m-0"
        data-entry={index}
        data-from={from}
        data-note
        data-state={state}
      >
        <RichText links={note.links} text={note.text} />
      </p>
    );
  }
  const open = note.kind === 'open';
  return (
    <div
      className="flex gap-2.5"
      data-entry={index}
      data-from={from}
      data-note
      data-state={state}
    >
      <Box open={open} />
      <span>
        <span className="sr-only">{open ? 'In progress: ' : 'Done: '}</span>
        <RichText links={note.links} text={note.text} />
      </span>
    </div>
  );
}

type ConvoNotesProps = {
  notes: Note[];
  /** One flag per note: has it landed yet? */
  shown: boolean[];
  paused: boolean;
  projectCount: number;
  /** Hidden on a phone while the Transcript tab is open. */
  off: boolean;
  /** The "You asked" group, when the visitor has asked something. */
  children?: ReactNode;
};

/** The right column: the notes the conversation turns into. */
export default function ConvoNotes({
  notes,
  shown,
  paused,
  projectCount,
  off,
  children,
}: ConvoNotesProps) {
  const lines: Shown[] = notes.map((note, i) => ({
    note,
    index: i,
    shown: shown.at(i) ?? true,
  }));

  return (
    <section
      className="flex min-w-0 max-w-[400px] flex-[1_1_320px] flex-col gap-5 rounded-[14px] bg-panel p-8 phone:p-6 text-[0.9688rem] leading-[1.55]"
      data-col="notes"
      data-off={off ? '' : undefined}
      id="notes"
    >
      <h2 className="m-0 font-semibold text-xl leading-7">Notes</h2>
      {GROUPS.map((group) => {
        const inGroup = lines.filter((l) => l.note.group === group);
        const first = inGroup.at(0);
        const last = inGroup.at(-1);
        if (!(first && last)) {
          return null;
        }
        return (
          <div className="relative flex flex-col gap-2" key={group}>
            {group === 'Who' && !first.shown && !off ? (
              <output className="absolute inset-x-0 top-0 phone:block hidden text-muted">
                {paused
                  ? 'Resume or skip to see the notes.'
                  : 'Notes will appear as the conversation plays.'}
              </output>
            ) : null}
            <h3 className="lab" data-note data-state={stateOf(first.shown)}>
              {group}
            </h3>
            {inGroup.map((line) => (
              <NoteLine key={line.note.text} {...line} />
            ))}
            {group === 'Made' ? (
              <p
                className="m-0 ml-[26px]"
                data-note
                data-state={stateOf(last.shown)}
              >
                <TextLink href="/projects">
                  {`All ${numberWord(projectCount)}, in detail`}
                </TextLink>
              </p>
            ) : null}
          </div>
        );
      })}
      {children}
      <a
        className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-3xl bg-ink px-[18px] font-medium text-[0.9375rem] text-bg no-underline hover:text-bg"
        href="/resume"
      >
        <svg
          aria-hidden="true"
          fill="none"
          height="16"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.6"
          viewBox="0 0 16 16"
          width="16"
        >
          <path d="M8 2.5v8" />
          <path d="M4.5 7.5L8 11l3.5-3.5" />
          <path d="M3 13.5h10" />
        </svg>
        Take the notes: resume, PDF
      </a>
    </section>
  );
}
