import { expect, test } from 'bun:test';
import { firstSentence, numberWord, splitPhrases, wordPieces } from './text';

test('splits around a highlight', () => {
  expect(
    splitPhrases("I'm a software engineer from Bangladesh.", [
      { kind: 'hl', phrase: 'software engineer from Bangladesh' },
    ])
  ).toEqual([
    { kind: 'text', text: "I'm a " },
    { kind: 'hl', text: 'software engineer from Bangladesh' },
    { kind: 'text', text: '.' },
  ]);
});

test('a missing phrase leaves the text whole', () => {
  expect(
    splitPhrases('Ramble since 2023.', [{ kind: 'hl', phrase: 'Peaches' }])
  ).toEqual([{ kind: 'text', text: 'Ramble since 2023.' }]);
});

test('links and highlights mix in reading order', () => {
  const out = splitPhrases('Write to hi@shakirul.com or see GitHub.', [
    {
      kind: 'link',
      phrase: 'GitHub',
      href: 'https://github.com/KhanShaheb34',
    },
    {
      kind: 'link',
      phrase: 'hi@shakirul.com',
      href: 'mailto:hi@shakirul.com',
    },
  ]);
  expect(out.map((s) => s.kind)).toEqual([
    'text',
    'link',
    'text',
    'link',
    'text',
  ]);
  expect(out[1]).toEqual({
    kind: 'link',
    text: 'hi@shakirul.com',
    href: 'mailto:hi@shakirul.com',
  });
});

test('overlapping phrases keep the earlier one', () => {
  expect(
    splitPhrases('tea hills near Sylhet', [
      { kind: 'hl', phrase: 'tea hills' },
      { kind: 'hl', phrase: 'hills near' },
    ])
  ).toEqual([
    { kind: 'hl', text: 'tea hills' },
    { kind: 'text', text: ' near Sylhet' },
  ]);
});

test('number words', () => {
  expect(numberWord(12)).toBe('twelve');
  expect(numberWord(9, { capital: true })).toBe('Nine');
  expect(numberWord(21)).toBe('21');
});

test('the first sentence ends at the first full stop', () => {
  expect(firstSentence('One thing. Then another.')).toBe('One thing.');
  expect(firstSentence('No full stop here')).toBe('No full stop here');
});

test('wordPieces numbers each word, across highlights and links', () => {
  const pieces = wordPieces([
    { kind: 'text', text: 'Write to ' },
    { kind: 'link', text: 'hi@shakirul.com', href: 'mailto:hi@shakirul.com' },
    { kind: 'text', text: '.' },
  ]);
  expect(pieces).toEqual([
    [
      { text: 'Write', word: 0 },
      { text: ' ', word: null },
      { text: 'to', word: 1 },
      { text: ' ', word: null },
    ],
    // The full stop belongs to the same word as the address before it.
    [{ text: 'hi@shakirul.com', word: 2 }],
    [{ text: '.', word: 2 }],
  ]);
});

test('wordPieces counts the same words a split on spaces does', () => {
  const text = 'I own Peaches, the meeting agent inside the product: it wakes.';
  const pieces = wordPieces(
    splitPhrases(text, [{ kind: 'hl', phrase: 'Peaches, the meeting agent' }])
  );
  const numbered = pieces.flat().filter((piece) => piece.word !== null);
  expect(numbered.map((piece) => piece.text)).toEqual(text.split(' '));
  expect(numbered.at(-1)?.word).toBe(text.split(' ').length - 1);
});
