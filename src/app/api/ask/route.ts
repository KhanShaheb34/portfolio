import { after } from 'next/server';
import { answer, answerBasis } from '@/lib/ask/answer';
import { type Cache, cacheOn } from '@/lib/ask/cache';
import { handleAsk, summarize } from '@/lib/ask/handle';
import { checkLimit, store } from '@/lib/ask/limit';
import { reportQuestion } from '@/lib/ask/posthog';

/** The model answers in a few seconds; never hold a request longer than this. */
export const maxDuration = 30;

let cache: Cache | null = null;

/** Answers are kept in the same store that counts the questions. */
function answersKept(): Cache | undefined {
  const redis = store();
  if (redis) {
    cache ??= cacheOn(redis, answerBasis());
  }
  return cache ?? undefined;
}

/** See `handleAsk` for what comes back. */
export function POST(request: Request) {
  return handleAsk(request, {
    enabled: process.env.ASK_ENABLED === '1',
    limit: checkLimit,
    answer,
    cache: answersKept,
    later: after,
    record: (asked) =>
      reportQuestion(asked, {
        key: process.env.NEXT_PUBLIC_POSTHOG_KEY,
        send: fetch,
      }),
    report: (error) => {
      // biome-ignore lint/suspicious/noConsole: the function log is the only record of why a question failed
      console.error('ask failed', summarize(error));
    },
  });
}
