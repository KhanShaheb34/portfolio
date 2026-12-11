import type { ReactNode } from 'react';
import RichText from '@/components/transcript/RichText';
import type { Block, SegState } from '@/lib/conversation';

type ConvoTranscriptProps = {
  blocks: Block[];
  questions: SegState[];
  sentences: SegState[][];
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
  questions,
  sentences,
  off,
  blockRefs,
  children,
}: ConvoTranscriptProps) {
  return (
    <section
      className="flex min-w-0 max-w-[660px] flex-[1_1_520px] flex-col gap-11"
      data-col="transcript"
      data-off={off ? '' : undefined}
    >
      <h2 className="lab -mb-4">Transcript</h2>
      {blocks.map((block, b) => {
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
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <p
                className="m-0 text-[0.9375rem] text-muted leading-[1.375rem]"
                data-seg
                data-state={asked}
              >
                {block.question}
              </p>
              <p className="m-0 text-pretty phone:text-[1.1875rem] text-[1.3125rem] leading-[1.6]">
                {block.sentences.map((sentence, s) => (
                  <span key={sentence.text}>
                    {s > 0 ? ' ' : null}
                    <span
                      data-seg
                      data-sent={`${b}-${s}`}
                      data-state={sentences.at(b)?.at(s) ?? 'f'}
                    >
                      <RichText
                        highlight={sentence.highlight}
                        links={sentence.links}
                        text={sentence.text}
                      />
                    </span>
                  </span>
                ))}
              </p>
            </div>
          </div>
        );
      })}
      {children}
    </section>
  );
}
