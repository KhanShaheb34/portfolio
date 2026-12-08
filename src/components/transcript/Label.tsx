import type { ReactNode } from 'react';

/** Small uppercase mono label: section names, dates, badges. */
export default function Label({
  as: Tag = 'p',
  className,
  children,
}: {
  as?: 'p' | 'h2' | 'h3' | 'span';
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag className={className ? `lab ${className}` : 'lab'}>{children}</Tag>
  );
}
