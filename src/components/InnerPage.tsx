import type { ReactNode } from 'react';
import SiteHeader from '@/components/site/SiteHeader';

type InnerPageProps = {
  backHref?: string;
  backLabel?: string;
  children: ReactNode;
};

// Temporary bridge: old pages get the new header until each is rebuilt on PageShell.
export default function InnerPage({ children }: InnerPageProps) {
  return (
    <div className="min-h-screen bg-bg text-ink" data-testid="inner-page">
      <div className="mx-auto max-w-2xl px-8 py-8">
        <SiteHeader />
        <div className="mt-10 space-y-10">{children}</div>
      </div>
    </div>
  );
}
