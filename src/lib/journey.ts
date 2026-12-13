// Release the page even when scripts are slow, blocked or never hydrate.
export const JOURNEY_SCRIPT = `;(() => {
  try {
    const root = document.documentElement;
    if (location.pathname !== '/') return;
    // Navigation timing describes this document load only. A later client
    // link to Home from a restored project is still a fresh visit.
    if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') {
      root.dataset.homeReturn = '';
      return;
    }
    if (location.hash || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    root.dataset.convo = 'play';
    setTimeout(() => {
      if (!document.querySelector('[data-convo-live]')) delete root.dataset.convo;
    }, 4000);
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
