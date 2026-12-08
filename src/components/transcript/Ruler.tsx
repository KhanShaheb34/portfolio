const FULL = 100;

/** Tick ruler with a peach playhead. Decorative: progress is also in the status text. */
export default function Ruler({
  percent = 0,
  className,
}: {
  percent?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={
        className ? `relative h-[22px] ${className}` : 'relative h-[22px]'
      }
    >
      <div className="absolute inset-x-0 bottom-0 h-2.5 bg-[repeating-linear-gradient(90deg,var(--tick)_0_1px,transparent_1px_8px)]" />
      <div
        className="absolute bottom-0 h-[22px] w-0.5 bg-acc transition-[left] duration-300 ease-linear motion-reduce:transition-none"
        style={{ left: `${Math.min(FULL, Math.max(0, percent))}%` }}
      />
    </div>
  );
}
