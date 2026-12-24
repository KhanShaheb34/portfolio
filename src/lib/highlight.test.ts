import { expect, test } from 'bun:test';
import { readFile } from 'node:fs/promises';
import { Glob } from 'bun';
import hljs from 'highlight.js/lib/core';
import './highlight';

const FENCE = /^```(\w+)$/gm;

test('every code language in the posts is loaded', async () => {
  const languages = new Set<string>();
  for await (const path of new Glob('src/app/posts/*/page.mdx').scan()) {
    const text = await readFile(path, 'utf8');
    for (const [, language] of text.matchAll(FENCE)) {
      languages.add(language);
    }
  }
  // Diagrams are drawn by Mermaid, not coloured.
  languages.delete('mermaid');
  expect(languages.size).toBeGreaterThan(0);
  expect([...languages].filter((name) => !hljs.getLanguage(name))).toEqual([]);
});
