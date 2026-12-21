import { expect, test } from 'bun:test';
import { type Deps, handleAsk, summarize } from './handle';
import type { AskReply } from './schema';

const RECORD_TEST_LIMIT_MS = 1000;

const REPLY: AskReply = { answer: 'Yes.', notes: ['A fact'], inScope: true };

function ask(body: unknown, headers: Record<string, string> = {}) {
  return new Request('http://site.test/api/ask', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function deps(over: Partial<Deps> = {}): Deps & { seen: string[] } {
  const seen: string[] = [];
  return {
    seen,
    enabled: true,
    limit: (ip) => {
      seen.push(`limit:${ip}`);
      return Promise.resolve({ ok: true });
    },
    answer: (question) => {
      seen.push(`answer:${question}`);
      return Promise.resolve(REPLY);
    },
    ...over,
  };
}

test('a question is limited by address, then answered', async () => {
  const d = deps();
  const response = await handleAsk(
    ask({ question: ' Hi? ' }, { 'x-forwarded-for': '9.9.9.9, 10.0.0.1' }),
    d
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(REPLY);
  expect(d.seen).toEqual(['limit:9.9.9.9', 'answer:Hi?']);
  expect(response.headers.get('cache-control')).toBe('no-store');
});

test('a body that is not a question is refused before anything is spent', async () => {
  for (const body of [{ nope: 1 }, { question: '' }, 'not json']) {
    const d = deps();
    const response = await handleAsk(ask(body), d);
    expect(response.status).toBe(400);
    expect(d.seen).toEqual([]);
  }
  const long = await handleAsk(ask({ question: 'x'.repeat(301) }), deps());
  expect(long.status).toBe(400);
});

test('over the limit is 429 and the model is never called', async () => {
  for (const reason of ['ip', 'global'] as const) {
    const d = deps({ limit: () => Promise.resolve({ ok: false, reason }) });
    const response = await handleAsk(ask({ question: 'Hi?' }), d);
    expect(response.status).toBe(429);
    expect(d.seen).toEqual([]);
  }
});

test('with no limiter set up, nothing is answered', async () => {
  const d = deps({
    limit: () => Promise.resolve({ ok: false, reason: 'off' }),
  });
  const response = await handleAsk(ask({ question: 'Hi?' }), d);
  expect(response.status).toBe(503);
  expect(d.seen).toEqual([]);
});

test('switched off, nothing is answered', async () => {
  const d = deps({ enabled: false });
  const response = await handleAsk(ask({ question: 'Hi?' }), d);
  expect(response.status).toBe(503);
  expect(d.seen).toEqual([]);
});

test('a limiter or a model that throws is 503, never a crash', async () => {
  const noLimit = deps({ limit: () => Promise.reject(new Error('redis')) });
  expect((await handleAsk(ask({ question: 'Hi?' }), noLimit)).status).toBe(503);
  const noModel = deps({ answer: () => Promise.reject(new Error('model')) });
  expect((await handleAsk(ask({ question: 'Hi?' }), noModel)).status).toBe(503);
});

test('a failure is written down by name and status, and nothing else', () => {
  // A gateway error can quote the request in its message, question and all.
  const error = Object.assign(
    new Error('Invalid prompt: "what a visitor typed"'),
    {
      name: 'GatewayError',
      statusCode: 403,
      requestBodyValues: { prompt: 'what a visitor typed' },
      cause: new Error('the whole response body'),
    }
  );
  expect(summarize(error)).toBe('GatewayError 403');
  expect(summarize(new Error('what a visitor typed'))).toBe('Error');
  expect(summarize('boom')).toBe('unknown failure');
});

test('a store that cannot even be opened is 503, and is not opened for a refused request', async () => {
  let opened = 0;
  const cache = () => {
    opened += 1;
    throw new Error('bad store address');
  };
  const reported: unknown[] = [];
  const d = deps({ cache, report: (error) => reported.push(error) });
  expect((await handleAsk(ask({ question: 'Hi?' }), d)).status).toBe(503);
  expect(opened).toBe(1);
  expect(reported).toHaveLength(1);

  const off = deps({ cache, enabled: false });
  expect((await handleAsk(ask({ question: 'Hi?' }), off)).status).toBe(503);
  expect((await handleAsk(ask({}), d)).status).toBe(400);
  expect(opened).toBe(1);
});

function memory(kept: AskReply | null = null) {
  const seen: string[] = [];
  return {
    seen,
    cache: {
      get: (question: string) => {
        seen.push(`get:${question}`);
        return Promise.resolve(kept);
      },
      set: (question: string) => {
        seen.push(`set:${question}`);
        return Promise.resolve();
      },
    },
  };
}

test('a question answered before does not go to the model again', async () => {
  const kept: AskReply = { answer: 'Kept.', notes: [], inScope: true };
  const { cache, seen } = memory(kept);
  const d = deps({ cache: () => cache });
  const response = await handleAsk(ask({ question: 'Hi?' }), d);
  expect(await response.json()).toEqual(kept);
  expect(d.seen).toEqual(['limit:unknown']);
  expect(seen).toEqual(['get:Hi?']);
});

test('a new answer is kept for the next visitor', async () => {
  const { cache, seen } = memory();
  const d = deps({ cache: () => cache });
  const response = await handleAsk(ask({ question: 'Hi?' }), d);
  expect(await response.json()).toEqual(REPLY);
  expect(d.seen).toEqual(['limit:unknown', 'answer:Hi?']);
  expect(seen).toEqual(['get:Hi?', 'set:Hi?']);
});

test('a kept answer still counts against the limits', async () => {
  const { cache, seen } = memory(REPLY);
  const d = deps({
    cache: () => cache,
    limit: () => Promise.resolve({ ok: false, reason: 'ip' }),
  });
  expect((await handleAsk(ask({ question: 'Hi?' }), d)).status).toBe(429);
  expect(seen).toEqual([]);
});

test('a store that cannot remember does not stop an answer', async () => {
  const reported: unknown[] = [];
  const broken = () => Promise.reject(new Error('store down'));
  const d = deps({
    cache: () => ({ get: broken, set: broken }),
    report: (error) => reported.push(error),
  });
  const response = await handleAsk(ask({ question: 'Hi?' }), d);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(REPLY);
  // The store's own error can quote the command, reply included: not logged.
  expect(reported.map(String)).toEqual([
    'Error: answer cache read failed',
    'Error: answer cache write failed',
  ]);
});

test('a store that never answers is given up on, and the question is still answered', async () => {
  const reported: unknown[] = [];
  const stalled = () =>
    new Promise<never>(() => {
      // Never settles, as a hung connection would not.
    });
  const d = deps({
    cache: () => ({ get: stalled, set: stalled }),
    cacheWaitMs: 10,
    report: (error) => reported.push(error),
  });
  const response = await handleAsk(ask({ question: 'Hi?' }), d);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(REPLY);
  expect(reported.map(String)).toEqual([
    'Error: answer cache read failed',
    'Error: answer cache write failed',
  ]);
});

test('the reply does not wait for the store to keep it', async () => {
  const reported: unknown[] = [];
  const later: Array<() => Promise<void>> = [];
  let kept = 0;
  const d = deps({
    cache: () => ({
      get: () => Promise.resolve(null),
      set: () => {
        kept += 1;
        return Promise.reject(new Error('store down'));
      },
    }),
    later: (work) => later.push(work),
    report: (error) => reported.push(error),
  });
  const response = await handleAsk(ask({ question: 'Hi?' }), d);
  expect(await response.json()).toEqual(REPLY);
  // Handed over, not yet done: the response is already on its way.
  expect(kept).toBe(0);
  expect(later).toHaveLength(1);
  await later.at(0)?.();
  expect(kept).toBe(1);
  expect(reported.map(String)).toEqual(['Error: answer cache write failed']);
});

test('an answered question is recorded, with where it came from', async () => {
  const kept = new Map<string, AskReply>();
  const cache = {
    get: (question: string) => Promise.resolve(kept.get(question) ?? null),
    set: (question: string, reply: AskReply) => {
      kept.set(question, reply);
      return Promise.resolve();
    },
  };
  const recorded: unknown[] = [];
  const d = deps({
    cache: () => cache,
    record: (asked) => {
      recorded.push(asked);
      return Promise.resolve();
    },
  });
  const headers = { host: 'site.test' };
  await handleAsk(ask({ question: 'Hi?', source: 'chip' }, headers), d);
  await handleAsk(ask({ question: 'Hi?' }, headers), d);
  expect(recorded).toEqual([
    {
      question: 'Hi?',
      reply: REPLY,
      source: 'chip',
      cached: false,
      host: 'site.test',
    },
    {
      question: 'Hi?',
      reply: REPLY,
      source: 'typed',
      cached: true,
      host: 'site.test',
    },
  ]);
});

test('a refused or failed question is not recorded', async () => {
  const recorded: unknown[] = [];
  const record = (asked: unknown) => {
    recorded.push(asked);
    return Promise.resolve();
  };
  await handleAsk(ask({ question: '' }), deps({ record }));
  await handleAsk(ask({ question: 'Hi?' }), deps({ record, enabled: false }));
  await handleAsk(
    ask({ question: 'Hi?' }),
    deps({ record, limit: () => Promise.resolve({ ok: false, reason: 'ip' }) })
  );
  await handleAsk(
    ask({ question: 'Hi?' }),
    deps({ record, answer: () => Promise.reject(new Error('down')) })
  );
  expect(recorded).toEqual([]);
});

test('a hung record is given up on after its own wait, not the cache wait', async () => {
  const started = Date.now();
  const response = await handleAsk(
    ask({ question: 'Hi?' }),
    deps({
      recordWaitMs: 20,
      record: () =>
        new Promise<void>(() => {
          // Never settles, as a hung connection would not.
        }),
    })
  );
  expect(response.status).toBe(200);
  expect(Date.now() - started).toBeLessThan(RECORD_TEST_LIMIT_MS);
});

test('a record that fails or hangs does not stop an answer', async () => {
  const reported: unknown[] = [];
  const report = (error: unknown) => reported.push(error);
  const failing = await handleAsk(
    ask({ question: 'Hi?' }),
    deps({ report, record: () => Promise.reject(new Error('Hi? leaked')) })
  );
  const hanging = await handleAsk(
    ask({ question: 'Hi?' }),
    deps({
      report,
      recordWaitMs: 20,
      record: () =>
        new Promise<void>(() => {
          // Never settles, as a hung connection would not.
        }),
    })
  );
  expect(failing.status).toBe(200);
  expect(hanging.status).toBe(200);
  expect(reported.map(String)).toEqual([
    'Error: question record failed',
    'Error: question record failed',
  ]);
});

test('the reply does not wait for the record', async () => {
  const later: Array<() => Promise<void>> = [];
  const recorded: unknown[] = [];
  const response = await handleAsk(
    ask({ question: 'Hi?' }),
    deps({
      later: (work) => later.push(work),
      record: (asked) => {
        recorded.push(asked);
        return Promise.resolve();
      },
    })
  );
  expect(response.status).toBe(200);
  expect(recorded).toEqual([]);
  await Promise.all(later.map((work) => work()));
  expect(recorded).toHaveLength(1);
});

test('a failure of our own keeps its name in the log line', async () => {
  const reported: unknown[] = [];
  await handleAsk(
    ask({ question: 'Hi?' }),
    deps({
      report: (error) => reported.push(error),
      record: () => Promise.reject(new Error('Hi? leaked')),
    })
  );
  expect(reported.map(summarize)).toEqual(['question record failed']);
  expect(summarize(new Error('Hi? leaked'))).toBe('Error');
});
