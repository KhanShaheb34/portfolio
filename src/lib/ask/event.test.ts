import { expect, test } from 'bun:test';
import { questionEvent } from './event';
import { OUT_OF_SCOPE } from './schema';

const ANSWERED = { answer: 'Yes.', notes: [], inScope: true };

test('a question is reported as typed, with whether it was answered', () => {
  expect(
    questionEvent('  Do you take contract work? ', ANSWERED, 'typed')
  ).toEqual({
    name: 'question asked',
    properties: {
      question: 'Do you take contract work?',
      answered: true,
      suggested: false,
      source: 'typed',
    },
  });
});

test('a suggestion is marked, however it was typed', () => {
  expect(
    questionEvent("what's your STACK", ANSWERED, 'typed').properties.suggested
  ).toBe(true);
});

test('a declined question says so', () => {
  const declined = { answer: OUT_OF_SCOPE, notes: [], inScope: false };
  expect(
    questionEvent('Favourite film?', declined, 'typed').properties.answered
  ).toBe(false);
});

test('the answer itself is not reported', () => {
  expect(JSON.stringify(questionEvent('Hi?', ANSWERED, 'typed'))).not.toContain(
    'Yes.'
  );
});

test('an email address or phone number in a question is not reported', () => {
  const event = questionEvent(
    'Can you write to jo.smith+work@example.co.uk or call +880 1712-345678?',
    ANSWERED,
    'typed'
  );
  expect(event.properties.question).toBe(
    'Can you write to [email] or call [phone]?'
  );
});

test('years and small numbers are left alone', () => {
  const question = 'What did you do in 2023, and what is 20,000 commits?';
  expect(questionEvent(question, ANSWERED, 'typed').properties.question).toBe(
    question
  );
});

const reported = (question: string) =>
  questionEvent(question, ANSWERED, 'typed').properties.question;

test('a phone number in other digits, or with other dashes, is not reported', () => {
  expect(
    reported(
      'Call me on \u09e6\u09e7\u09ed\u09e7\u09e8\u09e9\u09ea\u09eb\u09ec\u09ed\u09ee?'
    )
  ).toBe('Call me on [phone]?');
  expect(reported('Call 202\u2011555\u20110100 today')).toBe(
    'Call [phone] today'
  );
  expect(
    reported('Ring \uff10\uff11\uff17\uff11 \uff12\uff13\uff14\uff15 please')
  ).toBe('Ring [phone] please');
});

test('a short phone number is not reported', () => {
  expect(reported('My number is 6123 4567, call me')).toBe(
    'My number is [phone], call me'
  );
});

test('an email address with letters beyond a to z is not reported', () => {
  expect(reported('Write to Zo\u00eb@example.org please')).toBe(
    'Write to [email] please'
  );
});

test('a span of years is left alone', () => {
  const question = 'What did you build in 2019-2023?';
  expect(reported(question)).toBe(question);
});

test('a suggestion says whether it was clicked or typed', () => {
  expect(
    questionEvent("What's your stack?", ANSWERED, 'chip').properties.source
  ).toBe('chip');
});

test('unusual but valid email addresses are not reported', () => {
  expect(reported('Mail "jo smith"@example.com now')).toBe('Mail [email] now');
  expect(reported('Mail jo@[192.168.0.1] now')).toBe('Mail [email] now');
  expect(reported("Mail o'brien@example.com now")).toBe('Mail [email] now');
  expect(reported('Mail a%b@example.com now')).toBe('Mail [email] now');
});

test('a seven-digit or slash-separated phone number is not reported', () => {
  expect(reported('Call 555-0123 now')).toBe('Call [phone] now');
  expect(reported('Call +49 30/12345678 now')).toBe('Call [phone] now');
});

test('contact details hidden behind invisible or full-width characters are not reported', () => {
  expect(reported('Call 0171​2345​678 now')).toBe('Call [phone] now');
  expect(reported('Call 0171­2345⁠678 now')).toBe('Call [phone] now');
  expect(reported('Call （０１７）１２３－４５６７ now')).toBe(
    'Call [phone] now'
  );
  expect(reported('Mail jo​@example．org now')).toBe('Mail [email] now');
});
