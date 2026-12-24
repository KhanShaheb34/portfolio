import { createHash } from 'node:crypto';
import { type AskReply, parseReply, sameQuestion } from './schema';

/** A week: long enough to spare the model, short enough to outgrow a poor answer. */
const KEEP_SECONDS = 604_800;
/** An hour for "I don't have an answer": the model may have judged a fair question wrongly. */
const KEEP_REFUSAL_SECONDS = 3600;
const HASH_LENGTH = 16;

/** Answers already given, so the same question does not go to the model twice. */
export type Cache = {
  get: (question: string) => Promise<AskReply | null>;
  set: (question: string, reply: AskReply) => Promise<void>;
};

/** The two calls this needs from the Redis client. */
export type Shelf = {
  get: (key: string) => Promise<unknown>;
  set: (
    key: string,
    value: AskReply,
    options: { ex: number }
  ) => Promise<unknown>;
};

const short = (text: string) =>
  createHash('sha256').update(text).digest('hex').slice(0, HASH_LENGTH);

/**
 * Hashes of what an answer rests on (model, rules, site) and of the question.
 * The first is in the key so a change to any of them forgets every answer; the question is hashed so the
 * store never holds what a visitor typed.
 */
export function keyFor(question: string, context: string): string {
  return `ask:answer:${short(context)}:${short(sameQuestion(question))}`;
}

export function cacheOn(shelf: Shelf, context: string): Cache {
  return {
    get: async (question) =>
      parseReply(await shelf.get(keyFor(question, context))),
    set: async (question, reply) => {
      await shelf.set(keyFor(question, context), reply, {
        ex: reply.inScope ? KEEP_SECONDS : KEEP_REFUSAL_SECONDS,
      });
    },
  };
}
