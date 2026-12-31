const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const SHORT_MONTH_LENGTH = 3;

// Dates are split as text, never through Date, so the day cannot shift with
// the reader's or the server's time zone.
function parts(isoDate: string) {
  const [year, month, day] = isoDate.split('-');
  const monthName = MONTHS[Number(month) - 1];
  if (!(year && monthName && day)) {
    return null;
  }
  return { year, monthName, day: Number(day) };
}

/** "25 Nov 2025" */
export function formatShortDate(isoDate: string): string {
  const d = parts(isoDate);
  return d
    ? `${d.day} ${d.monthName.slice(0, SHORT_MONTH_LENGTH)} ${d.year}`
    : isoDate;
}

/** "25 November 2025" */
export function formatLongDate(isoDate: string): string {
  const d = parts(isoDate);
  return d ? `${d.day} ${d.monthName} ${d.year}` : isoDate;
}

/** "November 2025", from a date with or without a day */
export function formatMonth(isoDate: string): string {
  const [year, month] = isoDate.split('-');
  const monthName = MONTHS[Number(month) - 1];
  return year && monthName ? `${monthName} ${year}` : isoDate;
}

/** "2025" */
export function formatYear(isoDate: string): string {
  return parts(isoDate)?.year ?? isoDate;
}
