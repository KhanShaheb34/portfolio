import { type KeyboardEvent, useId } from 'react';
import Ruler from '@/components/transcript/Ruler';
import {
  type Conversation,
  clockText,
  questionAt,
  WITHOUT_SOUND,
} from '@/lib/conversation';

type ConvoControlsProps = {
  status: string;
  percent: number;
  listenLabel: string;
  onListen: () => void;
  actLabel: string;
  onAct: () => void;
  /** Some lines are still hidden. With reduced motion none ever are. */
  linesWaiting: boolean;
  data: Conversation;
  /** While listening: where the voice is, in seconds. Otherwise null. */
  position: number | null;
  onSeek: (seconds: number) => void;
};

/** How far the arrow keys and Page Up and Down move along the recording, in seconds. */
const STEP = 5;
const LEAP = 15;

type SeekProps = {
  data: Conversation;
  position: number;
  onSeek: (seconds: number) => void;
};

/**
 * The ruler as a slider, laid over the ticks while the voice is in use. It
 * is a real range input, see-through, so the pointer, touch and assistive
 * technology all work the usual way; the keys move in steps that suit a
 * minute and a half of talk.
 */
function Seek({ data, position, onSeek }: SeekProps) {
  const keys: Record<string, number> = {
    ArrowRight: position + STEP,
    ArrowUp: position + STEP,
    ArrowLeft: position - STEP,
    ArrowDown: position - STEP,
    PageUp: position + LEAP,
    PageDown: position - LEAP,
    Home: 0,
    End: data.duration,
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const to = keys[event.key];
    if (typeof to === 'number') {
      event.preventDefault();
      onSeek(to);
    }
  };
  return (
    <input
      aria-label="Position in the recording"
      aria-valuetext={`${clockText(position)} of ${clockText(data.duration)}. ${questionAt(data, position)}`}
      className="-top-3 absolute inset-x-0 m-0 h-11 w-full cursor-pointer appearance-none opacity-0"
      max={Math.ceil(data.duration)}
      min={0}
      onChange={(event) => onSeek(Number(event.target.value))}
      onKeyDown={onKeyDown}
      step={1}
      type="range"
      value={Math.round(position)}
    />
  );
}

/** Status line, the Listen and Skip/Replay buttons, and the progress ruler. */
export default function ConvoControls({
  status,
  percent,
  listenLabel,
  onListen,
  actLabel,
  linesWaiting,
  onAct,
  data,
  position,
  onSeek,
}: ConvoControlsProps) {
  const hint = useId();
  // Lines still waiting are hidden from assistive technology too. They start
  // when they scroll into view, or follow the voice while it is in use. Say
  // which, where the way out is.
  const waiting = linesWaiting && actLabel === 'Skip to notes';
  return (
    <>
      <div className="controls mt-8 phone:mt-7 flex flex-wrap items-center gap-3">
        <button
          className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[22px] border border-ink bg-ink px-[18px] font-medium phone:text-[0.875rem] text-[0.9375rem] text-bg"
          onClick={onListen}
          type="button"
        >
          <svg
            aria-hidden="true"
            fill="none"
            height="16"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            viewBox="0 0 16 16"
            width="16"
          >
            <path d="M2.5 6v4h2.5l3.5 3V3L5 6H2.5z" />
            <path d="M11 5.5a3.5 3.5 0 010 5" />
            <path d="M12.8 3.6a6 6 0 010 8.8" />
          </svg>
          {listenLabel}
        </button>
        <button
          aria-describedby={waiting ? hint : undefined}
          aria-label={actLabel}
          className="h-11 cursor-pointer rounded-[22px] border border-line bg-transparent px-[18px] font-medium phone:text-[0.875rem] text-[0.9375rem] text-ink"
          onClick={onAct}
          type="button"
        >
          {actLabel === 'Skip to notes' ? (
            <>
              Skip<span className="phone:hidden"> to notes</span>
            </>
          ) : (
            actLabel
          )}
        </button>
        {waiting ? (
          <span className="sr-only" id={hint}>
            {position === null
              ? 'The conversation appears line by line as you scroll.'
              : 'The conversation appears line by line as the voice reaches it.'}{' '}
            This shows all of it now.
          </span>
        ) : null}
        <span
          aria-live="polite"
          className={
            // A phone has no room for the status, except the one that explains
            // why nothing can be heard.
            status === WITHOUT_SOUND
              ? 'lab ml-auto'
              : 'lab phone:sr-only ml-auto'
          }
          data-testid="status"
        >
          {position === null ? null : status}
        </span>
      </div>
      <div className="seek relative mt-4 rounded-[4px]">
        <Ruler percent={percent} />
        {position === null ? null : (
          <Seek data={data} onSeek={onSeek} position={position} />
        )}
      </div>
      {position === null ? null : (
        <p
          className="lab mt-2 mb-0 normal-case tracking-normal"
          data-testid="elapsed"
        >
          {`${clockText(position)} / ${clockText(data.duration)}`}
        </p>
      )}
    </>
  );
}
