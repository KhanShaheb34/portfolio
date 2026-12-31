import type { ReactNode } from 'react';
import RichText from '@/components/transcript/RichText';
import type { Block, Note, SegState } from '@/lib/conversation';
import { NoteLine } from './ConvoNotes';

type ConvoTranscriptProps = {
  blocks: Block[];
  notes: Note[];
  shown: boolean[];
  questions: SegState[];
  sentences: SegState[][];
  /** Per block, sentence and word while listening; null when lines arrive whole. */
  words: SegState[][][] | null;
  /** Hidden on a phone while the Notes tab is open. */
  off: boolean;
  /** One ref callback per block, for the scroll observer. */
  blockRefs: ((el: HTMLDivElement | null) => void)[];
  /** The visitor's own questions and the Ask box, after the six blocks. */
  children?: ReactNode;
};

/** The left column: six questions and their answers, sentence by sentence. */
export default function ConvoTranscript({
  blocks,
  notes,
  shown,
  questions,
  sentences,
  words,
  off,
  blockRefs,
  children,
}: ConvoTranscriptProps) {
  return (
    <section
      className="flex min-w-0 max-w-[660px] flex-[1_1_520px] flex-col gap-9 phone:gap-11"
      data-col="transcript"
      data-off={off ? '' : undefined}
    >
      <h2 className="lab -mb-4 phone:hidden">Transcript</h2>
      {blocks.map((block, b) => {
        const index = notes.findIndex(
          (candidate) => candidate.after.block === b
        );
        const note = notes.at(index);
        const asked = questions.at(b) ?? 'f';
        return (
          <div className="flex gap-5" key={block.time} ref={blockRefs.at(b)}>
            <span
              className="lab phone:hidden flex-[0_0_48px] pt-[3px] normal-case tracking-normal"
              data-seg
              data-state={asked}
            >
              {block.time}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-2 phone:gap-3">
              <p
                className="m-0 font-medium text-[1.0625rem] text-muted leading-[1.375rem]"
                data-seg
                data-state={asked}
              >
                {block.question}
              </p>
              <p className="m-0 text-pretty phone:text-[1.125rem] text-[1.3125rem] leading-[1.6]">
                {block.sentences.map((sentence, s) => {
                  const timed = words?.at(b)?.at(s);
                  // A sentence with no word times arrives whole.
                  const byWord = timed?.length ? timed : undefined;
                  return (
                    <span key={sentence.text}>
                      {s > 0 ? ' ' : null}
                      <span
                        data-by-word={byWord ? '' : undefined}
                        data-seg
                        data-sent={`${b}-${s}`}
                        data-state={sentences.at(b)?.at(s) ?? 'f'}
                      >
                        <RichText
                          highlight={sentence.highlight}
                          links={sentence.links}
                          text={sentence.text}
                          words={byWord}
                        />
                      </span>
                    </span>
                  );
                })}
              </p>
              {index >= 0 && note ? (
                <div className="inline-note mt-2 phone:flex hidden items-start gap-3 rounded-[10px] bg-panel px-4 py-4 text-[0.9375rem] leading-6">
                  <span className="lab pt-1">Note</span>
                  <NoteLine
                    index={index}
                    note={note}
                    shown={shown.at(index) ?? true}
                  />
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
      {children}
    </section>
  );
}
