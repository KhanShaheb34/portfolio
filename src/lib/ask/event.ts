import { type AskReply, SUGGESTIONS, sameQuestion } from './schema';

type QuestionEvent = {
  name: 'question asked';
  properties: { question: string; answered: boolean; suggested: boolean };
};

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
/** A run of digits with the usual phone punctuation; counted below. */
const PHONE_LIKE = /\+?\d[\d\s().-]{7,}\d/g;
const NOT_DIGITS = /\D/g;
const PHONE_DIGITS = 9;

/**
 * The question without the contact details a visitor may have typed into it.
 * What people ask is worth keeping; whom to write back to is not ours to store.
 */
function withoutContacts(question: string): string {
  return question
    .replace(EMAIL, '[email]')
    .replace(PHONE_LIKE, (run) =>
      run.replace(NOT_DIGITS, '').length >= PHONE_DIGITS ? '[phone]' : run
    );
}

/**
 * What analytics is told about an answered question: the text, less any email
 * address or phone number, whether it got
 * an answer or the "I don't have an answer" line, and whether it is one of the
 * suggestions, which would otherwise crowd out what visitors thought to ask.
 */
export function questionEvent(
  question: string,
  reply: AskReply
): QuestionEvent {
  const asked = sameQuestion(question);
  return {
    name: 'question asked',
    properties: {
      question: withoutContacts(question.trim()),
      answered: reply.inScope,
      suggested: SUGGESTIONS.some((one) => sameQuestion(one) === asked),
    },
  };
}
