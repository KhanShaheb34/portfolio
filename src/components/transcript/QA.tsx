import type { ReactNode } from 'react';

/** A question in muted type with its answer below. */
export default function QA({
  question,
  size = 'lg',
  children,
}: {
  question: string;
  /** lg: 21px spoken answers. md: 19px for long write-ups and lists. */
  size?: 'lg' | 'md';
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="m-0 font-normal text-[0.9375rem] text-muted leading-[1.375rem]">
        {question}
      </h2>
      <div
        className={
          size === 'lg'
            ? 'flex flex-col gap-4 text-pretty phone:text-[1.1875rem] text-[1.3125rem] leading-[1.6]'
            : 'flex flex-col gap-4 text-pretty text-[1.1875rem] leading-[1.6]'
        }
      >
        {children}
      </div>
    </div>
  );
}
