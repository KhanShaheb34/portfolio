import experiencesData from '@/data/experiences.json' with { type: 'json' };
import type { Line } from './projects';

export type Experience = {
  company: string;
  position: string;
  duration: string;
  location: string;
  type: string;
  status: string;
  description: string;
  longDescription: string;
  responsibilities: string[];
  achievements: string[];
  technologies: string[];
  link?: string | null;
  /** A phrase from `description` to mark in peach on the work list. */
  highlight?: string;
  /** Lines from `achievements` that have not happened yet. */
  pending?: string[];
};

export interface ExperienceWithSlug extends Experience {
  slug: string;
}

const YEAR = /\b(?:19|20)\d{2}\b/g;

/** All roles in file order (newest first). */
export function getAllExperiences(): ExperienceWithSlug[] {
  return Object.entries(experiencesData).map(([slug, experience]) => ({
    ...(experience as Experience),
    slug,
  }));
}

export function getExperienceBySlug(slug: string): ExperienceWithSlug | null {
  return getAllExperiences().find((e) => e.slug === slug) ?? null;
}

export function getExperienceSlugs(): string[] {
  return Object.keys(experiencesData);
}

/** The role after `slug` in file order, wrapping to the first. */
export function getNextExperience(slug: string): ExperienceWithSlug {
  const all = getAllExperiences();
  const index = all.findIndex((e) => e.slug === slug);
  return all[(index + 1) % all.length];
}

/** "What happened" lines: ticked unless the line is listed in `pending`. */
export function achievementLines(experience: Experience): Line[] {
  const pending = experience.pending ?? [];
  return experience.achievements.map((text) => ({
    text,
    done: !pending.includes(text),
  }));
}

/** The earliest year mentioned in any role's duration. */
export function firstYear(): number {
  const years = getAllExperiences().flatMap((e) =>
    (e.duration.match(YEAR) ?? []).map(Number)
  );
  return Math.min(...years);
}
