'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { Suspense, useEffect } from 'react';
import { track } from '@/lib/analytics';

type PosthogProviderProps = {
  children: ReactNode;
};

function PostHogPageView() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!pathname) {
      return;
    }
    const query = searchParams.toString();
    track('$pageview', {
      $current_url: `${window.origin}${pathname}${query ? `?${query}` : ''}`,
    });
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
