'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import type { PostHog } from 'posthog-js';
import type { ReactNode } from 'react';
import { Suspense, useEffect } from 'react';

type PosthogProviderProps = {
  children: ReactNode;
};

let client: Promise<PostHog> | null = null;

/**
 * The analytics client, fetched and started on first use. Null when no key is
 * configured: then the library is never downloaded at all. Page views asked
 * for while it loads wait on the same promise, so none is lost.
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
      capture_pageview: false, // Page views are captured by hand, below.
    });
    return posthog;
  });
  return client;
}

async function capturePageView(url: string) {
  try {
    const posthog = await analytics();
    posthog?.capture('$pageview', { $current_url: url });
  } catch {
    // Analytics that cannot load must never break the page.
  }
}

function PostHogPageView() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!pathname) {
      return;
    }
    const query = searchParams.toString();
    capturePageView(`${window.origin}${pathname}${query ? `?${query}` : ''}`);
  }, [pathname, searchParams]);

  return null;
}

const PosthogProvider = ({ children }: PosthogProviderProps) => (
  <>
    <Suspense fallback={null}>
      <PostHogPageView />
    </Suspense>
    {children}
  </>
);

export default PosthogProvider;
