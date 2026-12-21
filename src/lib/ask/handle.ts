import type { Cache } from './cache';
import type { Verdict } from './limit';
import { type AskReply, parseQuestion, type Source } from './schema';

const BAD_REQUEST = 400;
const TOO_MANY = 429;
const UNAVAILABLE = 503;

/** One answered question, as it is handed to whatever keeps a record of them. */
export type Asked = {
  question: string;
  reply: AskReply;
  source: Source;
  /** True when the answer came from the ones already given, not the model. */
  cached: boolean;
  /** The site it was asked on, so previews can be told from the real one. */
  host: string;
};

export type Deps = {
  /** The switch that also shows the box: ASK_ENABLED. */
  enabled: boolean;
  limit: (ip: string) => Promise<Verdict>;
  answer: (question: string) => Promise<AskReply>;
  /**
   * Opens the answers already given. Without one, every question goes to the
   * model. Called only for a question that passed the limits, and inside the
   * handler's guard: a store that cannot be opened is a 503, not a crash.
   */
  cache?: () => Cache | undefined;
  /** How long a kept answer is waited for, read or written. */
  cacheWaitMs?: number;
  /** How long the question record may take before it is given up on. */
  recordWaitMs?: number;
  /**
   * Runs work once the response has gone (Next's `after`), so the reply does
   * not wait for the store to keep it. Without one, the write is waited for.
   */
  later?: (work: () => Promise<void>) => void;
  /**
   * Told of every answered question, once the reply is on its way. It is only
   * a record: when it fails or hangs, the question is still answered.
   */
  record?: (asked: Asked) => Promise<void>;
  /** Where a failure is written down; the visitor only sees "Not sent." */
  report?: (error: unknown) => void;
};

/**
 * A failure of our own, with a fixed line that is safe to log. A store's or a
 * provider's error can quote what it was sending, so those are replaced by
 * one of these before they are reported.
 */
export class KnownFailure extends Error {}

/**
 * One line for the log: the kind of failure and its status. The message is
 * left out with the rest of the error: a provider can quote the request in
 * it, and that is the visitor's question. A failure of our own is the
 * exception: its message is a fixed line, and says which part failed.
 */
export function summarize(error: unknown): string {
  if (!(error instanceof Error)) {
    return 'unknown failure';
  }
  if (error instanceof KnownFailure) {
    return error.message;
  }
  const status =
    'statusCode' in error && typeof error.statusCode === 'number'
      ? ` ${error.statusCode}`
      : '';
  return `${error.name}${status}`;
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

/** Vercel puts the visitor's address first in this header. */
function addressOf(request: Request): string {
  const first = request.headers.get('x-forwarded-for')?.split(',').at(0);
  return first?.trim() || 'unknown';
}

const refuse = (error: string, status: number) =>
  Response.json(
    { error },
    { status, headers: { 'cache-control': 'no-store' } }
  );

/** The store answers in tens of milliseconds; past this it is not going to. */
const CACHE_WAIT_MS = 2000;
/** The one wait for the question record: the handler and the sender share it. */
export const RECORD_WAIT_MS = 2000;

/** The promise, or a rejection once it has taken too long. */
function within<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('timed out')), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/**
 * The kept answer if there is one, else a new one, kept for next time. The
 * cache only saves a call: when it fails or hangs, the question is still
 * answered.
 */
async function answerOnce(
  question: string,
  deps: Deps
): Promise<{ reply: AskReply; cached: boolean }> {
  const cache = deps.cache?.();
  const wait = deps.cacheWaitMs ?? CACHE_WAIT_MS;
  // The store's own error can quote the command it was running, reply and
  // all, so a fixed line is reported in its place.
  const kept = cache
    ? await within(cache.get(question), wait).catch(() => {
        deps.report?.(new KnownFailure('answer cache read failed'));
        return null;
      })
    : null;
  if (kept) {
    return { reply: kept, cached: true };
  }
  const reply = await deps.answer(question);
  if (cache) {
    const keep = () =>
      within(cache.set(question, reply), wait).catch(() => {
        deps.report?.(new KnownFailure('answer cache write failed'));
      });
    if (deps.later) {
      deps.later(keep);
    } else {
      await keep();
    }
  }
  return { reply, cached: false };
}

/** Hands the question to the record, after the reply where that is possible. */
async function recordIt(asked: Asked, deps: Deps): Promise<void> {
  const record = deps.record;
  if (!record) {
    return;
  }
  // The record's own error can quote what it was sending, so a fixed line is
  // reported in its place.
  const write = () =>
    within(record(asked), deps.recordWaitMs ?? RECORD_WAIT_MS).catch(() => {
      deps.report?.(new KnownFailure('question record failed'));
    });
  if (deps.later) {
    deps.later(write);
  } else {
    await write();
  }
}

/**
 * POST /api/ask { question, source? } → 200 AskReply | 400 | 429 | 503.
 * Checked in order of cost: the body, the switch, the limits, the answers
 * already given, then the model.
 * The box shows its "Not sent." line for anything but 200.
 */
export async function handleAsk(
  request: Request,
  deps: Deps
): Promise<Response> {
  const parsed = parseQuestion(await readJson(request));
  if (!parsed.ok) {
    return refuse('bad_request', BAD_REQUEST);
  }
  if (!deps.enabled) {
    return refuse('unavailable', UNAVAILABLE);
  }
  try {
    const verdict = await deps.limit(addressOf(request));
    if (!verdict.ok) {
      return verdict.reason === 'off'
        ? refuse('unavailable', UNAVAILABLE)
        : refuse('too_many', TOO_MANY);
    }
    const { reply, cached } = await answerOnce(parsed.question, deps);
    await recordIt(
      {
        question: parsed.question,
        reply,
        source: parsed.source,
        cached,
        host: request.headers.get('host') ?? 'unknown',
      },
      deps
    );
    return Response.json(reply, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    deps.report?.(error);
    return refuse('unavailable', UNAVAILABLE);
  }
}
