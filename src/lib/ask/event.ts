import { type AskReply, SUGGESTIONS, sameQuestion } from './schema';

type QuestionEvent = {
  name: 'question asked';
  properties: { question: string; answered: boolean; suggested: boolean };
};

/**
 * What analytics is told about an answered question: the text, whether it got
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
      question: question.trim(),
      answered: reply.inScope,
      suggested: SUGGESTIONS.some((one) => sameQuestion(one) === asked),
    },
  };
}
