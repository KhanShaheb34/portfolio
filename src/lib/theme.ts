/** localStorage key for the visitor's theme choice: 'dark' or 'light'. */
export const THEME_KEY = 'theme';
/** localStorage key set once the home conversation has been seen to the end. */
export const SEEN_KEY = 'convo-seen';
/** Fired on window after the theme class changes, for canvases and diagrams. */
export const THEME_EVENT = 'themechange';
/** How long the pre-paint gate may hide the conversation before giving up. */
export const GATE_TIMEOUT_MS = 4000;

/**
 * Runs in <head> before the first paint.
 * 1. Theme: a stored choice wins, otherwise the system setting.
 * 2. Home, first visit, motion allowed: mark <html data-convo="play"> so the
 *    conversation starts hidden instead of flashing finished. If the page's
 *    scripts never take over, the mark is removed after four seconds.
 * Blocked storage counts as "seen": the page renders finished.
 */
export const PRE_PAINT_SCRIPT = `(function(){try{var d=document.documentElement,s=null,ok=true;try{s=localStorage}catch(e){ok=false}var t=null;try{t=s&&s.getItem('${THEME_KEY}')}catch(e){ok=false}var dark=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);d.classList.toggle('dark',dark);var seen='1';try{if(ok&&s)seen=s.getItem('${SEEN_KEY}')}catch(e){}if(!seen&&location.pathname==='/'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){d.dataset.convo='play';setTimeout(function(){if(!document.querySelector('[data-convo-live]'))delete d.dataset.convo},${GATE_TIMEOUT_MS})}}catch(e){}})()`;
