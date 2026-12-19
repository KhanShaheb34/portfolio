import { expect, test } from 'bun:test';
import { getAllPosts, getNextPost, kindLabel } from './blog';
import { formatLongDate, formatShortDate, formatYear } from './dates';

test('dates are formatted without a time zone shift', () => {
  expect(formatShortDate('2025-11-25')).toBe('25 Nov 2025');
  expect(formatLongDate('2025-11-25')).toBe('25 November 2025');
  expect(formatShortDate('2024-01-01')).toBe('1 Jan 2024');
  expect(formatYear('2026-01-01')).toBe('2026');
  expect(formatShortDate('soon')).toBe('soon');
});

test('four visible entries, newest first', () => {
  expect(getAllPosts().map((p) => p.slug)).toEqual([
    'montu-mia-system-design',
    'confusion-about-load-balancers',
    'instagram-system-breakdown',
    'why-not-px',
  ]);
});

test('next post skips outside items and wraps', () => {
  expect(getNextPost('confusion-about-load-balancers')?.slug).toBe(
    'why-not-px'
  );
  expect(getNextPost('why-not-px')?.slug).toBe(
    'confusion-about-load-balancers'
  );
  expect(getNextPost('mermaid-diagrams-demo')?.slug).toBe('why-not-px');
});

test('kind labels', () => {
  expect(kindLabel('video')).toBe('Talk');
  expect(kindLabel('book')).toBe('Book');
});

test('every highlight occurs in its excerpt', () => {
  const bad = getAllPosts()
    .filter((p) => p.highlight && !p.excerpt.includes(p.highlight))
    .map((p) => p.slug);
  expect(bad).toEqual([]);
});
