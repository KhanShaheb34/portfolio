import Link from 'next/link';
import type { ReactNode } from 'react';

/** Closing row of a page: where to go next, and one side link. */
export default function PageFoot({
  next,
  aside,
}: {
  next?: { prefix?: string; label: string; href: string };
  aside?: ReactNode;
}) {
  return (
    <div className="mt-[88px] flex flex-wrap justify-between gap-x-8 gap-y-2 text-base leading-normal">
      {next ? (
        <span>
          {next.prefix ?? 'Next: '}
          <Link href={next.href} prefetch>
            {next.label}
          </Link>
        </span>
      ) : (
        <span />
      )}
      {aside}
    </div>
  );
}
