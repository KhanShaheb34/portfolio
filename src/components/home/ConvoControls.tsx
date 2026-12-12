import type { KeyboardEvent } from 'react';
import Ruler from '@/components/transcript/Ruler';
import { type Conversation, clockText, questionAt } from '@/lib/conversation';

const BARS = ['a', 'b', 'c', 'd', 'e'];

type ConvoControlsProps = {
  status: string;
  /** The equaliser bars move while something is playing. */
  moving: boolean;
  percent: number;
  listenLabel: string;
  onListen: () => void;
  actLabel: string;
  onAct: () => void;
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
  moving,
  percent,
  listenLabel,
  onListen,
  actLabel,
  onAct,
  data,
  position,
  onSeek,
}: ConvoControlsProps) {
  return (
    <>
      <div className="controls mt-8 phone:mt-5 flex flex-wrap items-center justify-between gap-x-6 phone:gap-x-1 gap-y-2">
        <div className="lab flex items-center gap-3 phone:text-[0.6875rem]">
          <div
            aria-hidden="true"
            className="eq flex phone:hidden h-3.5 items-end gap-[3px]"
            data-on={moving ? '' : undefined}
          >
            {BARS.map((bar) => (
              <span key={bar} />
            ))}
          </div>
          <span aria-live="polite" data-testid="status">
            {position === null ? (
              <>
                <span className="phone:hidden">
                  {data.blocks.length} questions ·{' '}
                </span>
                {clockText(data.duration)} · AI voice
              </>
            ) : (
              status
            )}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 phone:gap-1">
          <button
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[22px] border border-ink bg-ink phone:px-3 px-[18px] font-medium phone:text-[0.875rem] text-[0.9375rem] text-bg"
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
            aria-label={actLabel}
            className="h-11 cursor-pointer rounded-[22px] border border-line bg-transparent phone:px-3 px-[18px] font-medium phone:text-[0.875rem] text-[0.9375rem] text-ink"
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
        </div>
      </div>
      <div className="seek relative mt-3 rounded-[4px]">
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
