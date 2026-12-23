import projectsData from '@/data/projects.json' with { type: 'json' };

export type ProjectSlug = keyof typeof projectsData;

export type Project = {
  title: string;
  badge: string;
  description: string;
  longDescription: string;
  technologies: string[];
  features: string[];
  github?: string | null;
  demo?: string | null;
  live?: string | null;
  images: string[];
  challenges: string[];
  impact: string[];
  status: 'active' | 'completed' | 'archived';
  featured?: boolean;
  /** One of the few shown large, with a screenshot, on the projects page. */
  top?: boolean;
  /** A phrase from `description` to mark in peach on list pages. */
  highlight?: string;
  /** Lines from `impact` that have not happened yet: shown with an empty box. */
  pending?: string[];
};

/** One line in a notes checklist. */
export type Line = { text: string; done: boolean };

export interface ProjectWithSlug extends Project {
  slug: string;
}

function getAllProjects(): ProjectWithSlug[] {
  return Object.entries(projectsData).map(([slug, project]) => ({
    ...project,
    slug,
    status: project.status as 'active' | 'completed' | 'archived',
  }));
}

export function getProjectBySlug(slug: string): ProjectWithSlug | null {
  // Own keys only: "toString" and "constructor" are on every object.
  if (!Object.hasOwn(projectsData, slug)) {
    return null;
  }
  const project = projectsData[slug as keyof typeof projectsData];

  return {
    ...project,
    slug,
    status: project.status as 'active' | 'completed' | 'archived',
  };
}

export function getProjectSlugs(): string[] {
  return Object.keys(projectsData);
}

/** Top projects, then featured, then the rest; file order within each group. */
export function getOrderedProjects(): ProjectWithSlug[] {
  const rank = ({ top, featured }: Project) => {
    if (top) {
      return 0;
    }
    return featured ? 1 : 2;
  };
  return getAllProjects().sort((a, b) => rank(a) - rank(b));
}

/** The project after `slug` in file order, wrapping to the first. */
export function getNextProject(slug: string): ProjectWithSlug {
  const all = getAllProjects();
  const index = all.findIndex((project) => project.slug === slug);
  return all[(index + 1) % all.length];
}

/** "What happened" lines: ticked unless the line is listed in `pending`. */
export function impactLines(project: Project): Line[] {
  return checklist(project.impact, project.pending);
}

/** Each line ticked, unless it is listed in `pending`. */
export function checklist(lines: string[], pending: string[] = []): Line[] {
  return lines.map((text) => ({ text, done: !pending.includes(text) }));
}
