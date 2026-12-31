import { questionEvent } from './event';
import { type Asked, RECORD_WAIT_MS } from './handle';

const CAPTURE = 'https://us.i.posthog.com/i/v0/e/';

type Deps = {
  /** The project key; without one nothing is sent. */
  key: string | undefined;
  /** `fetch`, or a stand-in for it. */
  send: (
    url: string,
    init: {
      method: string;
      headers: Record<string, string>;
      body: string;
      signal: AbortSignal;
    }
  ) => Promise<{ ok: boolean; status: number }>;
  /** How long the send may take before it is cancelled. */
  waitMs?: number;
};

/**
 * Tells PostHog about one answered question. Sent from the server because
 * tracker blockers stop the browser's events. It carries a throwaway id and no
 * person profile, so it is tied to no visitor.
 */
export async function reportQuestion(asked: Asked, deps: Deps): Promise<void> {
  if (!deps.key) {
    return;
  }
  const event = questionEvent(asked.question, asked.reply, asked.source);
  const response = await deps.send(CAPTURE, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    signal: AbortSignal.timeout(deps.waitMs ?? RECORD_WAIT_MS),
    body: JSON.stringify({
      api_key: deps.key,
      event: event.name,
      distinct_id: crypto.randomUUID(),
      properties: {
        ...event.properties,
        cached: asked.cached,
        $host: asked.host,
        $process_person_profile: false,
      },
    }),
  });
  if (!response.ok) {
    throw new Error(`PostHog answered ${response.status}`);
  }
}
