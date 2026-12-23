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

const ADDRESS = /https?:\/\/[^\s<>"']+/g;
/** What ends a sentence or a bracket, and so is not part of the address before it. */
const CLOSING = /[.,;:!?)\]]+$/;
const SCHEME = /^https?:\/\//;
const LAST_SLASH = /\/$/;

/**
 * Turns the web addresses in plain pieces into links, each shown without its
 * scheme: "github.com/name", not "https://github.com/name". Pieces that are
 * already links or highlights are left alone.
 */
export function linkAddresses(segments: Segment[]): Segment[] {
  return segments.flatMap((segment) => {
    if (segment.kind !== 'text') {
      return [segment];
    }
    const out: Segment[] = [];
    let cursor = 0;
    for (const match of segment.text.matchAll(ADDRESS)) {
      const href = match[0].replace(CLOSING, '');
      const start = match.index;
      if (start > cursor) {
        out.push({ kind: 'text', text: segment.text.slice(cursor, start) });
      }
      out.push({
        kind: 'link',
        text: href.replace(SCHEME, '').replace(LAST_SLASH, ''),
        href,
      });
      cursor = start + href.length;
    }
    if (cursor < segment.text.length) {
      out.push({ kind: 'text', text: segment.text.slice(cursor) });
    }
    return out;
  });
}

const SPACES = /(\s+)/;
const ONLY_SPACES = /^\s+$/;

/** A run of text inside a segment: part of word number `word`, or the space between two. */
export type WordPiece = { text: string; word: number | null };

/**
 * Cuts each segment into words and the spaces between them, numbering the
 * words the way a split on spaces would. A word that straddles two segments,
 * such as a linked address and the full stop after it, keeps one number.
 */
export function wordPieces(segments: Segment[]): WordPiece[][] {
  // `open` is true while the text so far ends inside a word.
  const at = { word: 0, open: false };
  return segments.map((segment) => {
    const pieces: WordPiece[] = [];
    for (const text of segment.text.split(SPACES)) {
      if (text === '') {
        continue;
      }
      if (ONLY_SPACES.test(text)) {
        at.word += at.open ? 1 : 0;
        at.open = false;
        pieces.push({ text, word: null });
      } else {
        at.open = true;
        pieces.push({ text, word: at.word });
      }
    }
    return pieces;
  });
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

/** What a screenshot shows, from its file name: "commit panel". */
export function shotName(src: string): string {
  return (src.split('/').at(-1) ?? '')
    .replace('.webp', '')
    .replaceAll('-', ' ');
}
