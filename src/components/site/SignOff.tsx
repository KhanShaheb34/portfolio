'use client';

import { usePathname } from 'next/navigation';

/** The footer's closing words. Only the home page has something to listen to. */
export function SignOffWords({ listened }: { listened: boolean }) {
  return (
    <>
      <p className="lab">{listened ? 'End of transcript' : 'End of notes'}</p>
      <p className="m-0 text-balance font-medium text-2xl leading-[1.35] tracking-[-0.01em]">
        {listened ? 'Thanks for listening.' : 'Thanks for reading.'}
      </p>
    </>
  );
}

export default function SignOff() {
  return <SignOffWords listened={usePathname() === '/'} />;
}
