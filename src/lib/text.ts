export type Mark =
  | { kind: 'hl'; phrase: string }
  | { kind: 'link'; phrase: string; href: string };

export type Segment = {
  kind: 'text' | 'hl' | 'link';
  text: string;
  href?: string;
};

type Found = { start: number; end: number; mark: Mark };

/**
 * Cuts `text` into plain, highlighted and linked pieces in reading order.
 * Each mark applies to the first occurrence of its phrase. A phrase that is
 * not in the text is skipped, and one that overlaps an earlier match is dropped.
 */
export function splitPhrases(text: string, marks: Mark[]): Segment[] {
  const found: Found[] = [];
  for (const mark of marks) {
    const start = mark.phrase ? text.indexOf(mark.phrase) : -1;
    if (start >= 0) {
      found.push({ start, end: start + mark.phrase.length, mark });
    }
  }
  found.sort((a, b) => a.start - b.start);

  const out: Segment[] = [];
  let cursor = 0;
  for (const { start, end, mark } of found) {
    if (start < cursor) {
      continue;
    }
    if (start > cursor) {
      out.push({ kind: 'text', text: text.slice(cursor, start) });
    }
    const piece = text.slice(start, end);
    out.push(
      mark.kind === 'link'
        ? { kind: 'link', text: piece, href: mark.href }
        : { kind: 'hl', text: piece }
    );
    cursor = end;
  }
  if (cursor < text.length) {
    out.push({ kind: 'text', text: text.slice(cursor) });
  }
  return out;
}

const WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
  'twenty',
];

/** 0 to 20 as a word, anything else as digits. */
export function numberWord(n: number, opts?: { capital?: boolean }): string {
  const word = WORDS.at(n);
  if (!Number.isInteger(n) || n < 0 || word === undefined) {
    return String(n);
  }
  return opts?.capital ? word.charAt(0).toUpperCase() + word.slice(1) : word;
}

const FIRST_SENTENCE = /^[^.]*\./;

/** The text up to and including its first full stop, or all of it when there is none. */
export function firstSentence(text: string): string {
  return text.match(FIRST_SENTENCE)?.at(0) ?? text;
}
