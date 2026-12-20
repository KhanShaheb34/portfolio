import { expect, test } from 'bun:test';
import {
  finalize,
  OUT_OF_SCOPE,
  parseQuestion,
  parseReply,
  SUGGESTIONS,
  sameQuestion,
  unasked,
} from './schema';

test('question is trimmed and bounded', () => {
  expect(parseQuestion({ question: '  What do you teach?  ' })).toEqual({
    ok: true,
    question: 'What do you teach?',
    source: 'typed',
  });
  expect(parseQuestion({ question: '   ' }).ok).toBe(false);
  expect(parseQuestion({ question: 'x'.repeat(301) }).ok).toBe(false);
  expect(parseQuestion({ nope: 1 }).ok).toBe(false);
});

test('a body that is not an object is refused', () => {
  expect(parseQuestion(null).ok).toBe(false);
  expect(parseQuestion('What do you teach?').ok).toBe(false);
  expect(parseQuestion({ question: 42 }).ok).toBe(false);
});

test('out of scope always gets the fixed line and no notes', () => {
  expect(
    finalize({
      answer: 'My favourite film is…',
      notes: ['Likes films'],
      inScope: false,
    })
  ).toEqual({ answer: OUT_OF_SCOPE, notes: [], inScope: false });
});

test('at most three notes', () => {
  expect(
    finalize({ answer: 'a', notes: ['1', '2', '3', '4'], inScope: true }).notes
  ).toHaveLength(3);
});

test('notes are trimmed and empty ones dropped', () => {
  expect(
    finalize({ answer: ' a ', notes: [' one ', '  ', 'two'], inScope: true })
  ).toEqual({ answer: 'a', notes: ['one', 'two'], inScope: true });
});

test('an in-scope reply with no answer becomes the fixed line', () => {
  expect(finalize({ answer: '  ', notes: ['x'], inScope: true })).toEqual({
    answer: OUT_OF_SCOPE,
    notes: [],
    inScope: false,
  });
});

test('a reply from the wire is checked before it is shown', () => {
  expect(
    parseReply({ answer: 'Yes.', notes: ['Teaches'], inScope: true })
  ).toEqual({ answer: 'Yes.', notes: ['Teaches'], inScope: true });
  expect(parseReply({ answer: 'Yes.' })).toBeNull();
  expect(parseReply({ answer: 1, notes: [], inScope: true })).toBeNull();
  expect(parseReply({ answer: 'a', notes: [1], inScope: true })).toBeNull();
  expect(parseReply(null)).toBeNull();
});

test('a suggestion that was asked is not offered again', () => {
  expect(unasked([])).toEqual(SUGGESTIONS);
  expect(unasked(["what's your  stack", 'Something else?'])).toEqual(
    SUGGESTIONS.slice(1)
  );
});

test('the refusal does not point at suggestions that may be gone', () => {
  expect(OUT_OF_SCOPE).not.toContain('below');
});

test('a curly apostrophe is the same question as a straight one', () => {
  expect(sameQuestion('What’s your stack?')).toBe(
    sameQuestion("What's your stack?")
  );
});

test('a question says whether it was a clicked suggestion; anything else is typed', () => {
  const source = (value: unknown) => {
    const parsed = parseQuestion({ question: 'Hi?', source: value });
    return parsed.ok ? parsed.source : null;
  };
  expect(source('chip')).toBe('chip');
  expect(source('typed')).toBe('typed');
  expect(source('other')).toBe('typed');
  expect(source(7)).toBe('typed');
});
