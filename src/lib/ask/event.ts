import {
  type AskReply,
  type Source,
  SUGGESTIONS,
  sameQuestion,
} from './schema';

type QuestionEvent = {
  name: 'question asked';
  properties: {
    question: string;
    answered: boolean;
    suggested: boolean;
    source: Source;
  };
};

/**
 * Anything around an @: letters of any alphabet, not only a to z, and a name
 * in quotes, which may hold spaces.
 */
const EMAIL = /(?:"[^"]*"|[^\s@,;:<>()]+)@[^\s@,;:<>()?!]+/gu;
/**
 * Seven or more digits, of any script, with the usual phone punctuation
 * between them: spaces, dots, brackets, slashes and every kind of dash.
 */
const PHONE = /[+\uff0b]?\(?\p{Nd}(?:[\s\p{Pd}()./\u00b7]*\p{Nd}){6,}/gu;
/** "2019-2023": two years, which is what the digits above would also match. */
const YEARS = /^(?:19|20)\d\d\s*\p{Pd}\s*(?:19|20)\d\d$/u;

/** Characters that take no room on screen: zero-width ones, soft hyphens. */
const INVISIBLE = /\p{Cf}/gu;

/**
 * The question with email addresses and phone numbers removed. It errs towards
 * removing: other long numbers go too. Full-width and invisible characters are
 * normalised first, so they cannot hide a number or an address.
 */
function withoutContacts(question: string): string {
  return question
    .normalize('NFKC')
    .replace(INVISIBLE, '')
    .replace(EMAIL, '[email]')
    .replace(PHONE, (run) => (YEARS.test(run) ? run : '[phone]'));
}

/**
 * What analytics is told about an answered question. `suggested` marks our own
 * suggestions, which would otherwise crowd out what visitors thought to ask.
 */
export function questionEvent(
  question: string,
  reply: AskReply,
  source: Source
): QuestionEvent {
  const asked = sameQuestion(question);
  return {
    name: 'question asked',
    properties: {
      question: withoutContacts(question.trim()),
      answered: reply.inScope,
      suggested: SUGGESTIONS.some((one) => sameQuestion(one) === asked),
      source,
    },
  };
}
