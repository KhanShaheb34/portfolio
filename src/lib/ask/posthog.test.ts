import { expect, test } from 'bun:test';
import type { Asked } from './handle';
import { reportQuestion } from './posthog';

const ASKED: Asked = {
  question: 'Mail jo@example.org about work?',
  reply: { answer: 'Yes.', notes: [], inScope: true },
  source: 'typed',
  cached: true,
  host: 'new.shakirul.com',
};

type Sent = { url: string; body: Record<string, unknown> };

function catcher(status = 200) {
  const sent: Sent[] = [];
  const send = (url: string, init: { body: string }) => {
    sent.push({ url, body: JSON.parse(init.body) });
    return Promise.resolve({ ok: status === 200, status });
  };
  return { sent, send };
}

test('a question goes to PostHog as an anonymous event', async () => {
  const { sent, send } = catcher();
  await reportQuestion(ASKED, { key: 'phc_test', send });
  expect(sent).toHaveLength(1);
  const { url, body } = sent.at(0) ?? { url: '', body: {} };
  expect(url).toBe('https://us.i.posthog.com/i/v0/e/');
  expect(body.api_key).toBe('phc_test');
  expect(body.event).toBe('question asked');
  expect(body.properties).toEqual({
    question: 'Mail [email] about work?',
    answered: true,
    suggested: false,
    source: 'typed',
    cached: true,
    $host: 'new.shakirul.com',
    $process_person_profile: false,
  });
});

test('each question gets its own throwaway id, so none is tied to a visitor', async () => {
  const { sent, send } = catcher();
  await reportQuestion(ASKED, { key: 'phc_test', send });
  await reportQuestion(ASKED, { key: 'phc_test', send });
  const ids = sent.map((one) => one.body.distinct_id);
  expect(ids.every((id) => typeof id === 'string' && id.length > 0)).toBe(true);
  expect(new Set(ids).size).toBe(2);
});

test('without a key nothing is sent', async () => {
  const { sent, send } = catcher();
  await reportQuestion(ASKED, { key: undefined, send });
  expect(sent).toEqual([]);
});

test('a refusal from PostHog is an error, without the question in it', async () => {
  const { send } = catcher(400);
  const failure = await reportQuestion(ASKED, { key: 'phc_test', send }).catch(
    (error: unknown) => String(error)
  );
  expect(failure).toBe('Error: PostHog answered 400');
});

test('a send that takes too long is cancelled, not just left behind', async () => {
  let signal: AbortSignal | undefined;
  const send = (_url: string, init: { signal?: AbortSignal }) => {
    signal = init.signal;
    return new Promise<never>((_, reject) => {
      init.signal?.addEventListener('abort', () =>
        reject(new Error('aborted'))
      );
    });
  };
  const outcome = await reportQuestion(ASKED, {
    key: 'phc_test',
    send,
    waitMs: 20,
  }).catch(() => 'rejected');
  expect(outcome).toBe('rejected');
  expect(signal?.aborted).toBe(true);
});
