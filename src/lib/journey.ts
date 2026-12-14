// Release the page even when scripts are slow, blocked or never hydrate.
export const JOURNEY_SCRIPT = `;(() => {
  try {
    const root = document.documentElement;
    if (location.pathname !== '/') return;
    // Navigation timing describes this document load only.
    if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') {
      root.dataset.homeReturn = '';
      return;
    }
    if (location.hash || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    root.dataset.convo = 'play';
    setTimeout(() => {
      if (document.querySelector('[data-convo-live]')) return;
      delete root.dataset.convo;
      // The finished page is now being read: scripts that turn up after this
      // must leave it finished instead of hiding it to play it.
      root.dataset.convoLate = '';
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
    // The opening belongs to this page load. Links between pages never set it.
    root.dataset.opening = '';
  } catch {}
})();`;

// The phone menu needs the page's scripts. If they never arrive, show the
// links in a row instead of a button that does nothing.
export const NAV_FALLBACK_SCRIPT = `;(() => {
  try {
    const root = document.documentElement;
    const giveUp = () => {
      if (!('app' in root.dataset)) root.dataset.static = '';
    };
    addEventListener('error', (event) => {
      const el = event.target;
      if (el && el.tagName === 'SCRIPT' && el.src) giveUp();
    }, true);
    setTimeout(giveUp, 5000);
  } catch {}
})();`;
