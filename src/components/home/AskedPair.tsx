import type { ReactNode } from 'react';

type AskedPairProps = {
  question: string;
  /** The answer, or "Thinking" while it is on its way. */
  children: ReactNode;
};

/**
 * One of the visitor's own questions in the transcript, with what follows it.
 * `ph-no-capture` keeps both out of PostHog's session recordings and click
 * capture: the reported event carries the question with contact details
 * removed, and a recording of the page would carry it as typed.
 */
export default function AskedPair({ question, children }: AskedPairProps) {
  return (
    <div className="ph-no-capture flex gap-5">
      <span className="lab phone:hidden flex-[0_0_48px] pt-[3px] normal-case tracking-normal">
        you
      </span>
      <div className="wrap-anywhere flex min-w-0 flex-1 flex-col gap-2">
        <p className="m-0 text-[0.9375rem] text-muted leading-[1.375rem]">
          {question}
        </p>
        {children}
      </div>
    </div>
  );
}

/** Stands in for the Ask box when it is switched off, or when scripts are. */
export function AskFallback({ className = '' }: { className?: string }) {
  return (
    <p className={`lab phone:pl-0 pl-[68px] ${className}`}>
      Your turn. Write to{' '}
      <a className="normal-case tracking-normal" href="mailto:hi@shakirul.com">
        hi@shakirul.com
      </a>
      .
    </p>
  );
}
