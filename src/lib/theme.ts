import { STARTS, TIMES, type TimeOfDay } from './time-of-day';

/**
 * localStorage key for the visitor's chosen time of day: 'morning', 'day',
 * 'evening' or 'night'. Older visits stored 'light' or 'dark', read as day and night.
 */
export const THEME_KEY = 'theme';
/** localStorage key set once the home conversation has been seen to the end. */
export const SEEN_KEY = 'convo-seen';
/** Fired on window after the time of day changes, for canvases and diagrams. */
export const THEME_EVENT = 'themechange';
/** The media query for a system set to dark mode. */
export const DARK_SYSTEM = '(prefers-color-scheme: dark)';
/** How long the pre-paint gate may hide the conversation before giving up. */
export const GATE_TIMEOUT_MS = 4000;

/** The time of day the page is showing now, as the pre-paint script or the button set it. */
export function shownTime(): TimeOfDay {
  const value = document.documentElement.dataset.time;
  return TIMES.find((time) => time === value) ?? 'day';
}

/** Show a time of day: night is the dark theme, the other three are light. */
export function showTime(time: TimeOfDay): void {
  const root = document.documentElement;
  if (root.dataset.time === time) {
    return;
  }
  root.dataset.time = time;
  root.classList.toggle('dark', time === 'night');
  window.dispatchEvent(new Event(THEME_EVENT));
}

/**
 * Runs in <head> before the first paint.
 * 1. Time of day: a stored choice wins (the old 'light' and 'dark' count as
 *    day and night), then night for a system in dark mode, otherwise the
 *    visitor's clock (the same order as lookFor in time-of-day.ts). It goes on <html> as
 *    data-time, with the dark class for night.
 * 2. Home, first visit, motion allowed: mark <html data-convo="play"> so the
 *    conversation starts hidden instead of flashing finished. If the page's
 *    scripts never take over, the mark is removed after four seconds.
 * Blocked storage counts as "seen": the page renders finished.
 */
export const PRE_PAINT_SCRIPT = `(function(){try{var d=document.documentElement,s=null,ok=true;try{s=localStorage}catch(e){ok=false}var t=null;try{t=s&&s.getItem('${THEME_KEY}')}catch(e){ok=false}if(t==='light')t='day';if(t==='dark')t='night';if(${JSON.stringify(TIMES)}.indexOf(t)<0){if(matchMedia('${DARK_SYSTEM}').matches){t='night'}else{var n=new Date(),m=n.getHours()*60+n.getMinutes();t=m>=${STARTS.night}||m<${STARTS.morning}?'night':m>=${STARTS.evening}?'evening':m>=${STARTS.day}?'day':'morning'}}d.dataset.time=t;d.classList.toggle('dark',t==='night');var seen='1';try{if(ok&&s)seen=s.getItem('${SEEN_KEY}')}catch(e){}if(!seen&&location.pathname==='/'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){d.dataset.convo='play';setTimeout(function(){if(!document.querySelector('[data-convo-live]'))delete d.dataset.convo},${GATE_TIMEOUT_MS})}}catch(e){}})()`;
