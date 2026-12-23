import askNotes from '@/data/ask-notes.json' with { type: 'json' };
import portfolio from '@/data/portfolio.json' with { type: 'json' };
import { getAllPosts } from '@/lib/blog';
import { conversation } from '@/lib/conversation';
import { getAllExperiences } from '@/lib/experiences';
import { getOrderedProjects } from '@/lib/projects';
import { pageUrl } from '@/lib/share';

const line = (label: string, value: string | null | undefined) =>
  value ? `${label}: ${value}` : '';

const list = (label: string, items: string[]) =>
  items.length > 0 ? `${label}:\n${items.map((i) => `- ${i}`).join('\n')}` : '';

/** Lines that have something in them, one per row. */
const rows = (...parts: string[]) => parts.filter(Boolean).join('\n');

function about(): string {
  const { intro, socialLinks, interests, academic, hobbies } = portfolio;
  const { education, research, teaching, certifications } = academic;
  return rows(
    '# About',
    intro.paragraphs.join('\n'),
    list(
      'Interests',
      interests.map((i) => `${i.title}: ${i.description}`)
    ),
    list(
      'Outside work',
      hobbies.map((h) => {
        const page = h.href?.startsWith('/') ? ` ${pageUrl(h.href)}` : '';
        return `${h.title}: ${h.description}${page}`;
      })
    ),
    `Education: ${education.degree}, ${education.institution}. ${education.details}`,
    list(
      'Research',
      research.map((r) => `${r.title}. ${r.description} ${r.url}`)
    ),
    list(
      'Teaching',
      teaching.map((t) => `${t.title}, ${t.institution}. ${t.details}`)
    ),
    list('Certifications and awards', certifications),
    list(
      'Reach me',
      socialLinks.map((link) => `${link.text}: ${link.href}`)
    ),
    line('Resume, a PDF to download', pageUrl('/resume'))
  );
}

function talk(): string {
  return rows(
    '# The conversation on the home page',
    ...conversation.blocks.map(
      (block) =>
        `Q: ${block.question}\nA: ${block.sentences.map((s) => s.text).join(' ')}`
    ),
    list(
      'Notes beside it',
      conversation.notes.map((note) => `${note.group}: ${note.text}`)
    )
  );
}

function work(): string {
  return rows(
    '# Work, newest first',
    ...getAllExperiences().map((role) =>
      rows(
        `## ${role.position}, ${role.company}`,
        `${role.duration}. ${role.type}. ${role.location}.`,
        role.description,
        role.longDescription,
        list('Did', role.responsibilities),
        list('Results', role.achievements),
        list('Not done yet', role.pending ?? []),
        line('Used', role.technologies.join(', ')),
        line('Link', role.link)
      )
    )
  );
}

function projects(): string {
  return rows(
    '# Projects',
    ...getOrderedProjects().map((project) =>
      rows(
        `## ${project.title} (${project.status})`,
        project.description,
        project.longDescription,
        list('Does', project.features),
        list('Hard parts', project.challenges),
        list('Results', project.impact),
        list('Not done yet', project.pending ?? []),
        line('Built with', project.technologies.join(', ')),
        line('Page', pageUrl(`/projects/${project.slug}`)),
        line('Code', project.github),
        line('Live', project.live ?? project.demo)
      )
    )
  );
}

function writing(): string {
  return rows(
    '# Writing and talks',
    ...getAllPosts().map(
      (post) =>
        `- ${post.title} (${post.kind}, ${post.date}): ${post.excerpt} ${
          post.externalUrl ?? pageUrl(`/posts/${post.slug}`)
        }`
    )
  );
}

type NoteSection = { title: string; facts: string[] };

/**
 * Facts that are true of me but have no page: src/data/ask-notes.json.
 * Everything in that file can reach a visitor, so it holds nothing private.
 */
export function notesText(sections: NoteSection[]): string {
  const filled = sections
    .map(({ title, facts }) => ({
      title,
      facts: facts.map((fact) => fact.trim()).filter(Boolean),
    }))
    .filter(({ facts }) => facts.length > 0);
  if (filled.length === 0) {
    return '';
  }
  return rows(
    '# More about me, not on the site',
    ...filled.map(({ title, facts }) =>
      rows(`## ${title}`, ...facts.map((fact) => `- ${fact}`))
    )
  );
}

let built = '';

/**
 * Everything the agent may answer from, as plain text: the About page, the
 * home conversation and its notes, every role, every project, the titles and
 * summaries of the writing, and the personal notes. Worked out once; the site only changes with
 * a build.
 */
export function buildSiteContext(): string {
  if (!built) {
    built = [
      about(),
      talk(),
      work(),
      projects(),
      writing(),
      notesText(askNotes.sections),
    ]
      .filter(Boolean)
      .join('\n\n');
  }
  return built;
}
