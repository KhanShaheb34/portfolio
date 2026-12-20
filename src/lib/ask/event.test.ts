import { expect, test } from 'bun:test';
import { questionEvent } from './event';
import { OUT_OF_SCOPE } from './schema';

const ANSWERED = { answer: 'Yes.', notes: [], inScope: true };

test('a question is reported as typed, with whether it was answered', () => {
  expect(questionEvent('  Do you take contract work? ', ANSWERED)).toEqual({
    name: 'question asked',
    properties: {
      question: 'Do you take contract work?',
      answered: true,
      suggested: false,
    },
  });
});

test('a suggestion is marked, however it was typed', () => {
  expect(
    questionEvent("what's your STACK", ANSWERED).properties.suggested
  ).toBe(true);
});

test('a declined question says so', () => {
  const declined = { answer: OUT_OF_SCOPE, notes: [], inScope: false };
  expect(questionEvent('Favourite film?', declined).properties.answered).toBe(
    false
  );
});

test('the answer itself is not reported', () => {
  expect(JSON.stringify(questionEvent('Hi?', ANSWERED))).not.toContain('Yes.');
});

test('an email address or phone number in a question is not reported', () => {
  const event = questionEvent(
    'Can you write to jo.smith+work@example.co.uk or call +880 1712-345678?',
    ANSWERED
  );
  expect(event.properties.question).toBe(
    'Can you write to [email] or call [phone]?'
  );
});

test('years and small numbers are left alone', () => {
  const question = 'What did you do in 2023, and what is 20,000 commits?';
  expect(questionEvent(question, ANSWERED).properties.question).toBe(question);
});
