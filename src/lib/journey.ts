// Release the page even when scripts are slow, blocked or never hydrate.
export const JOURNEY_SCRIPT = `;(() => {
  try {
    const root = document.documentElement;
    if (location.pathname !== '/' || location.hash ||
        (performance.getEntriesByType('navigation')[0]||{}).type==='back_forward' ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const guard = new AbortController();
    const release = () => {
      guard.abort();
      if (root.dataset.journey === 'waiting') {
        delete root.dataset.journey;
        root.dataset.journeySkipped = '';
      }
    };
    // Browsers can restore scroll before hydration. Only deliberate input
    // should skip the opening while we wait for the page to mount.
    for (const type of ['keydown','click','wheel','touchmove','focusin']) {
      addEventListener(type, release, {passive:true, signal:guard.signal});
    }
    setTimeout(release, 1500);
    root.dataset.journey = 'waiting';
  } catch {}
})();`;
