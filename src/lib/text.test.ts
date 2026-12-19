import { expect, test } from 'bun:test';
import { firstSentence, numberWord, splitPhrases } from './text';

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
