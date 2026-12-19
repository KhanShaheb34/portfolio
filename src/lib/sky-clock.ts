const MINUTE_MS = 60_000;
/** A little past the turn of the minute, so the clock has certainly moved on. */
const SLACK_MS = 30;

/**
 * Calls `tick` at the turn of each minute, but only while `el` is on screen and
 * the tab is showing, and once more whenever either comes back. Never more
 * often than that: nothing here runs per frame. Returns the function that stops it.
 */
export function everyMinuteInView(el: Element, tick: () => void): () => void {
  // Without an observer there is no telling, so assume it can be seen.
  let onScreen = typeof IntersectionObserver === 'undefined';
  let timer = 0;

  const due = () => onScreen && !document.hidden;

  const arm = () => {
    window.clearTimeout(timer);
    if (!due()) {
      return;
    }
    timer = window.setTimeout(
      () => {
        tick();
        arm();
      },
      MINUTE_MS - (Date.now() % MINUTE_MS) + SLACK_MS
    );
  };

  const wake = () => {
    if (due()) {
      tick();
    }
    arm();
  };

  const seen =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver((entries) => {
          onScreen = entries.at(-1)?.isIntersecting ?? false;
          wake();
        });
  seen?.observe(el);
  document.addEventListener('visibilitychange', wake);
  arm();

  return () => {
    window.clearTimeout(timer);
    seen?.disconnect();
    document.removeEventListener('visibilitychange', wake);
  };
}
