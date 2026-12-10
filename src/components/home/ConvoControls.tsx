import Ruler from '@/components/transcript/Ruler';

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
};

/** Status line, the Listen and Skip/Replay buttons, and the progress ruler. */
export default function ConvoControls({
  status,
  moving,
  percent,
  listenLabel,
  onListen,
  actLabel,
  onAct,
}: ConvoControlsProps) {
  return (
    <>
      <div className="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="lab flex items-center gap-3">
          <div
            aria-hidden="true"
            className="eq flex h-3.5 items-end gap-[3px]"
            data-on={moving ? '' : undefined}
          >
            {BARS.map((bar) => (
              <span key={bar} />
            ))}
          </div>
          <span aria-live="polite" data-testid="status">
            {status}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[22px] border border-ink bg-ink px-[18px] font-medium text-[0.9375rem] text-bg"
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
            className="h-11 cursor-pointer rounded-[22px] border border-line bg-transparent px-[18px] font-medium text-[0.9375rem] text-ink"
            onClick={onAct}
            type="button"
          >
            {actLabel}
          </button>
        </div>
      </div>
      <Ruler className="mt-3" percent={percent} />
      <p className="mt-2 mb-0 phone:text-left text-right text-[0.8125rem] text-muted leading-5">
        Listen plays an AI voice over soft music. It never starts on its own.
      </p>
    </>
  );
}
