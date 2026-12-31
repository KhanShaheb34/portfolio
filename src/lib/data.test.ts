import { expect, test } from 'bun:test';
import experiencesData from '@/data/experiences.json' with { type: 'json' };
import portfolioData from '@/data/portfolio.json' with { type: 'json' };
import projectsData from '@/data/projects.json' with { type: 'json' };
import {
  achievementLines,
  firstYear,
  getAllExperiences,
  getNextExperience,
} from './experiences';
import {
  checklist,
  getNextProject,
  getOrderedProjects,
  getProjectBySlug,
  impactLines,
} from './projects';

const BENGALI = /[ঀ-৿]/;

test('twelve projects, top ones first, then featured', () => {
  const all = getOrderedProjects();
  expect(all).toHaveLength(12);
  expect(all.slice(0, 3).map((p) => p.slug)).toEqual([
    'montu-mia',
    'ramble',
    'gg',
  ]);
  expect(all.slice(0, 9).every((p) => p.featured)).toBe(true);
  expect(all.slice(9).map((p) => p.slug)).toEqual([
    'coterm',
    'resume',
    'bochon',
  ]);
});

test('every top project has a screenshot to show', () => {
  const top = getOrderedProjects().filter((p) => p.top);
  expect(top.filter((p) => p.images.length === 0)).toEqual([]);
});

test('next project wraps in file order', () => {
  expect(getNextProject('montu-mia').slug).toBe('trak');
  expect(getNextProject('bochon').slug).toBe('montu-mia');
});

test('next role wraps in file order', () => {
  expect(getNextExperience('ramble').slug).toBe('thinking-lab');
  expect(getNextExperience('bengali-ai').slug).toBe('ramble');
});

test('every highlight occurs in its description', () => {
  const bad = [...getOrderedProjects(), ...getAllExperiences()]
    .filter((i) => i.highlight && !i.description.includes(i.highlight))
    .map((i) => i.slug);
  expect(bad).toEqual([]);
});

test('every pending line is a real line', () => {
  const badProjects = getOrderedProjects()
    .filter((p) => (p.pending ?? []).some((t) => !p.impact.includes(t)))
    .map((p) => p.slug);
  const badRoles = getAllExperiences()
    .filter((e) => (e.pending ?? []).some((t) => !e.achievements.includes(t)))
    .map((e) => e.slug);
  expect([...badProjects, ...badRoles]).toEqual([]);
});

test('ramble has an unticked line', () => {
  const lines = getOrderedProjects()
    .filter((p) => p.slug === 'ramble')
    .flatMap(impactLines);
  expect(lines.some((l) => !l.done)).toBe(true);
  expect(lines.some((l) => l.done)).toBe(true);
});

test('thinking lab has an unticked line', () => {
  const lines = getAllExperiences()
    .filter((e) => e.slug === 'thinking-lab')
    .flatMap(achievementLines);
  expect(lines.filter((l) => !l.done)).toHaveLength(1);
});

test('eight roles since 2020', () => {
  expect(getAllExperiences()).toHaveLength(8);
  expect(firstYear()).toBe(2020);
});

test('no Bengali text in site data', () => {
  const blob = JSON.stringify([projectsData, experiencesData, portfolioData]);
  expect(BENGALI.test(blob)).toBe(false);
});

test('names every object has are not projects', () => {
  for (const slug of [
    'toString',
    'constructor',
    '__proto__',
    'hasOwnProperty',
  ]) {
    expect(getProjectBySlug(slug)).toBeNull();
  }
  expect(getProjectBySlug('coterm')?.slug).toBe('coterm');
});

test('a checklist ticks every line that is not pending', () => {
  expect(checklist(['a', 'b'], ['b'])).toEqual([
    { text: 'a', done: true },
    { text: 'b', done: false },
  ]);
  expect(checklist(['a'])).toEqual([{ text: 'a', done: true }]);
});
