import { VISIT_KEY } from './theme';

export const ARRIVAL_KEY = 'sylhet-intro-seen';

// Only a fresh landing at the top of the homepage gets the opening. A direct
// ?intro=1 link lets someone preview it again without resetting their notes.
// Release the page even when scripts are slow, blocked or never hydrate.
export const JOURNEY_SCRIPT = `;(() => {
  try {
    const root = document.documentElement;
    if (location.pathname !== '/' || location.hash || scrollY ||
        matchMedia('(prefers-reduced-motion: reduce)').matches ||
        performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return;
    const preview = new URLSearchParams(location.search).get('intro') === '1';
    if (!preview && (localStorage.getItem('${ARRIVAL_KEY}') ||
        localStorage.getItem('${VISIT_KEY}') === '1')) return;
    localStorage.setItem('${ARRIVAL_KEY}', '1');
    const guard = new AbortController();
    const release = () => {
      guard.abort();
      if (root.dataset.journey === 'waiting') delete root.dataset.journey;
    };
    for (const type of ['keydown','click','wheel','scroll','focusin']) {
      addEventListener(type, release, {passive:true, signal:guard.signal});
    }
    setTimeout(release, 1500);
    root.dataset.journey = 'waiting';
  } catch {}
})();`;
