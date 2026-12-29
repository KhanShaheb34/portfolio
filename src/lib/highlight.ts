import hljs from 'highlight.js/lib/core';
import css from 'highlight.js/lib/languages/css';
import xml from 'highlight.js/lib/languages/xml';

// Only the languages the posts use. Add one here when a post needs it.
hljs.registerLanguage('css', css);
hljs.registerLanguage('html', xml);

/** Colours every code block on the page. */
export function colourCode() {
  hljs.highlightAll();
}
