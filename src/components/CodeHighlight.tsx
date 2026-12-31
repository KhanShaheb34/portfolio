'use client';

import { useEffect } from 'react';

/** Colours the code blocks on the page. Downloads nothing when there are none. */
const CodeHighlight = () => {
  useEffect(() => {
    // The same blocks highlightAll() would take: diagrams are not inside <pre>.
    if (!document.querySelector('pre code')) {
      return;
    }
    import('@/lib/highlight')
      .then(({ colourCode }) => colourCode())
      .catch(() => {
        // Without colours the code still reads fine.
      });
  }, []);

  return null;
};

export default CodeHighlight;
