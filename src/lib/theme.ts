import { STARTS, TIMES, type TimeOfDay } from './time-of-day';

/**
 * localStorage key for the visitor's chosen time of day: 'morning', 'day',
 * 'evening' or 'night'. Older visits stored 'light' or 'dark', read as day and night.
 */
export const THEME_KEY = 'theme';
/** Fired on window after the time of day changes, for canvases and diagrams. */
export const THEME_EVENT = 'themechange';
/** The media query for a system set to dark mode. */
export const DARK_SYSTEM = '(prefers-color-scheme: dark)';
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
 */
export const PRE_PAINT_SCRIPT = `(function(){try{var d=document.documentElement,s=null;try{s=localStorage}catch(e){}var t=null;try{t=s&&s.getItem('${THEME_KEY}')}catch(e){}if(t==='light')t='day';if(t==='dark')t='night';if(${JSON.stringify(TIMES)}.indexOf(t)<0){if(matchMedia('${DARK_SYSTEM}').matches){t='night'}else{var n=new Date(),m=n.getHours()*60+n.getMinutes();t=m>=${STARTS.night}||m<${STARTS.morning}?'night':m>=${STARTS.evening}?'evening':m>=${STARTS.day}?'day':'morning'}}d.dataset.time=t;d.classList.toggle('dark',t==='night');}catch(e){}})()`;
