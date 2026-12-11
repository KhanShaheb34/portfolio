/**
 * The transcript beside its notes. Wide windows: two flexible columns with a
 * generous gap. Between the phone layout and 1031px there is no room for
 * that, and the columns used to wrap one under the other; there they share
 * the width about five to three with a smaller gap. On a phone: one column.
 */
export const TWO_COLUMNS =
  'flex flex-wrap items-start justify-between gap-x-[88px] tablet:grid tablet:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] tablet:gap-x-[clamp(24px,4vw,56px)]';
