'use client';

import { useEffect } from 'react';

/** Colours the code blocks on the page. Downloads nothing when there are none. */
const CodeHighlight = () => {
  useEffect(() => {
    // The same blocks highlightAll() would take: diagrams are not inside <pre>.
    if (!document.querySelector('pre code')) {
      return;
    }
    const highlightCode = async () => {
      try {
        const hljs = await import('highlight.js/lib/common');
        hljs.default.highlightAll();
      } catch (_error) {
        // highlight.js is optional; ignore failures during client hydration
      }
    };

    highlightCode();
  }, []);

  return null;
};

export default CodeHighlight;
