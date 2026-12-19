import { answer } from '@/lib/ask/answer';
import { handleAsk, summarize } from '@/lib/ask/handle';
import { checkLimit } from '@/lib/ask/limit';

/** The model answers in a few seconds; never hold a request longer than this. */
export const maxDuration = 30;

/** See `handleAsk` for what comes back. */
export function POST(request: Request) {
  return handleAsk(request, {
    enabled: process.env.ASK_ENABLED === '1',
    limit: checkLimit,
    answer,
    report: (error) => {
      // biome-ignore lint/suspicious/noConsole: the function log is the only record of why a question failed
      console.error('ask failed', summarize(error));
    },
  });
}
