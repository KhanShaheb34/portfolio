/** The contract between the Ask box and POST /api/ask. */

export const MAX_QUESTION = 300;
const MAX_NOTES = 3;

export const OUT_OF_SCOPE =
  "I don't have an answer to that one. Ask me something else, or write to hi@shakirul.com.";

export const SUGGESTIONS = [
  "What's your stack?",
  'What was hard about Peaches?',
  'What do you teach?',
  'How do you use AI when you code?',
];

const SPACES = /\s+/g;
const CLOSING_MARKS = /[\s?!.]+$/;
/** The apostrophes a phone keyboard types in place of the plain one. */
const APOSTROPHES = /[\u2018\u2019\u02bc\u2032\uff07]/g;

/** One question however it was typed: case, spacing, closing marks
 * and the kind of apostrophe aside. */
export function sameQuestion(question: string): string {
  return question
    .trim()
    .toLowerCase()
    .replace(APOSTROPHES, "'")
    .replace(SPACES, ' ')
    .replace(CLOSING_MARKS, '');
}

/** The suggestions the visitor has not asked yet. */
export function unasked(asked: string[]): string[] {
  const done = new Set(asked.map(sameQuestion));
  return SUGGESTIONS.filter((one) => !done.has(sameQuestion(one)));
}

export type AskReply = { answer: string; notes: string[]; inScope: boolean };

/** How the question was asked: a click on a suggestion, or the field. */
export type Source = 'chip' | 'typed';

type Parsed = { ok: true; question: string; source: Source } | { ok: false };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/**
 * The request body: one question, trimmed, 1 to 300 characters, and whether
 * it was a clicked suggestion. Anything else in `source` counts as typed.
 */
export function parseQuestion(body: unknown): Parsed {
  if (!isRecord(body) || typeof body.question !== 'string') {
    return { ok: false };
  }
  const question = body.question.trim();
  if (question.length === 0 || question.length > MAX_QUESTION) {
    return { ok: false };
  }
  return {
    ok: true,
    question,
    source: body.source === 'chip' ? 'chip' : 'typed',
  };
}

/** The response body as it arrives in the browser; null when it is not a reply. */
export function parseReply(body: unknown): AskReply | null {
  if (
    !isRecord(body) ||
    typeof body.answer !== 'string' ||
    typeof body.inScope !== 'boolean' ||
    !Array.isArray(body.notes) ||
    body.notes.some((note) => typeof note !== 'string')
  ) {
    return null;
  }
  return finalize({
    answer: body.answer,
    notes: body.notes,
    inScope: body.inScope,
  });
}

/** What may be shown: out of scope gets the fixed line and no notes; at most three notes. */
export function finalize(raw: AskReply): AskReply {
  const answer = raw.answer.trim();
  if (!raw.inScope || answer.length === 0) {
    return { answer: OUT_OF_SCOPE, notes: [], inScope: false };
  }
  const notes = raw.notes
    .map((note) => note.trim())
    .filter((note) => note.length > 0)
    .slice(0, MAX_NOTES);
  return { answer, notes, inScope: true };
}
