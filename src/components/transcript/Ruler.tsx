const FULL = 100;

/**
 * Tick ruler. With `percent` it is a progress bar with a peach playhead (the
 * home page); without it, a plain row of ticks, because nothing plays there.
 * Decorative: progress is also in the status text, and the home page lays a
 * slider over it while the voice is in use.
 */
export default function Ruler({
  percent,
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
      data-ruler=""
    >
      <div className="absolute inset-x-0 bottom-0 h-2.5 bg-[repeating-linear-gradient(90deg,var(--tick)_0_1px,transparent_1px_8px)]" />
      {typeof percent === 'number' ? (
        <div
          className="absolute bottom-0 h-[22px] w-0.5 bg-acc transition-[left] duration-300 ease-linear motion-reduce:transition-none"
          data-playhead=""
          style={{ left: `${Math.min(FULL, Math.max(0, percent))}%` }}
        />
      ) : null}
    </div>
  );
}
