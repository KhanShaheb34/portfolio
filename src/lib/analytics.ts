import type { PostHog } from 'posthog-js';

type Properties = Record<string, string | number | boolean>;

let client: Promise<PostHog> | null = null;

/**
 * The analytics client, fetched and started on first use. Null when no key is
 * configured: then the library is never downloaded at all. Events sent while
 * it loads wait on the same promise, so none is lost.
 */
function analytics(): Promise<PostHog> | null {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key) {
    return null;
  }
  client ??= import('posthog-js').then(({ default: posthog }) => {
    posthog.init(key, {
      api_host: '/relay-RpyN',
      ui_host: 'https://us.posthog.com',
      capture_pageview: false, // Page views are captured by hand.
    });
    return posthog;
  });
  return client;
}

/** Send one event from the browser. Does nothing without a key. */
export async function track(name: string, properties: Properties) {
  try {
    const posthog = await analytics();
    posthog?.capture(name, properties);
  } catch {
    // Analytics that cannot load must never break the page.
  }
}
