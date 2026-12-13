import type { ReactNode } from 'react';

/** Page background and the 1180px content column every page sits in. */
export default function Frame({
  children,
  testId,
}: {
  children: ReactNode;
  testId?: string;
}) {
  return (
    <div
      className="site-frame min-h-screen bg-bg phone:pt-3 pt-8 pb-28 text-ink"
      data-testid={testId}
    >
      <div className="mx-auto flex max-w-[1180px] flex-col px-[clamp(20px,5vw,72px)]">
        {children}
      </div>
    </div>
  );
}
