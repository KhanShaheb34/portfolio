import type { Metadata } from 'next';
import { getLocalPosts, getPostBySlug } from './blog';
import { getAllExperiences } from './experiences';
import { getProjectBySlug, getProjectSlugs } from './projects';

/**
 * Where the site lives. Production is shakirul.com; a preview on its own
 * domain sets SITE_URL so shared links point at the preview, not at production.
 */
const END_SLASH = /\/$/;
export const SITE_URL = (
  process.env.SITE_URL ?? 'https://shakirul.com'
).replace(END_SLASH, '');
export const SITE_NAME = 'Shakirul Hasan Khan';
const HANDLE = '@shaakirul';
export const CARD_SIZE = { width: 1200, height: 630 };

/**
 * For a page that is not there. Left alone it would inherit the home page's
 * address, link preview and "index" from the layout, and so pass itself off
 * as a copy of the home page.
 */
export const NOT_THERE: Metadata = {
  description: null,
  robots: { index: false, follow: false },
  alternates: null,
  openGraph: null,
  twitter: null,
};

/** The full address of a page: "/" is the bare site address. */
export function pageUrl(path: string): string {
  return path === '/' ? SITE_URL : `${SITE_URL}${path}`;
}

/** What the picture for a shared link says. */
export type Card = {
  /** Small line on top: the section. */
  label: string;
  title: string;
  /** One or two lines under the title. */
  line: string;
};

type Share = {
  /** The page's own name, without the site name after it. */
  title: string;
  description: string;
  path: string;
  /** Which picture in /share/ goes with it. */
  card: string;
  type?: 'website' | 'article' | 'profile';
  publishedTime?: string;
  keywords?: string[];
};

/**
 * Everything a page tells a browser tab and a link preview. A page's
 * openGraph block replaces the site-wide one rather than adding to it, so
 * every field is given here each time.
 */
export function shareMeta(share: Share): Metadata {
  const url = pageUrl(share.path);
  const home = share.path === '/';
  // A full address: on a preview, Next would otherwise point a relative one at
  // the protected *.vercel.app host, which no platform can read.
  const image = {
    url: `${SITE_URL}/share/${share.card}`,
    ...CARD_SIZE,
    alt: home
      ? `${share.title}, software engineer`
      : `${share.title}, by ${SITE_NAME}`,
    type: 'image/png',
  };
  return {
    title: home ? share.title : `${share.title} | ${SITE_NAME}`,
    description: share.description,
    ...(share.keywords ? { keywords: share.keywords } : {}),
    alternates: { canonical: url },
    openGraph: {
      type: share.type ?? 'website',
      locale: 'en_US',
      url,
      siteName: SITE_NAME,
      title: share.title,
      description: share.description,
      images: [image],
      ...(share.publishedTime
        ? { publishedTime: share.publishedTime, authors: [SITE_NAME] }
        : {}),
    },
    twitter: {
      card: 'summary_large_image',
      site: HANDLE,
      creator: HANDLE,
      title: share.title,
      description: share.description,
      images: [image],
    },
  };
}

const SECTIONS: Record<string, Card> = {
  home: {
    label: 'shakirul.com',
    title: SITE_NAME,
    line: 'A short conversation, and the notes it turned into.',
  },
  about: {
    label: 'About',
    title: SITE_NAME,
    line: 'Where I studied, what I published, what I teach, and how to reach me.',
  },
  photos: {
    label: 'Photography',
    title: 'What do you see out there?',
    line: 'Birds, books, a cat with one eye shut, and a lot of sky.',
  },
  work: {
    label: 'Work',
    title: 'Where I have worked',
    line: 'And what shipped at each place.',
  },
  projects: {
    label: 'Projects',
    title: 'Things I have made',
    line: 'A meeting agent, a book, and the tools I needed that week.',
  },
  writing: {
    label: 'Writing',
    title: 'Writing',
    line: 'System design, mostly, and the occasional question that confused me.',
  },
};

/** Every picture there is, by name: the sections, then one per role, project and post. */
export function allCards(): Record<string, Card> {
  const cards: Record<string, Card> = { ...SECTIONS };
  for (const role of getAllExperiences()) {
    cards[`work-${role.slug}`] = {
      label: 'Work',
      title: `${role.position} at ${role.company}`,
      line: role.description,
    };
  }
  for (const slug of getProjectSlugs()) {
    const project = getProjectBySlug(slug);
    if (project) {
      cards[`project-${slug}`] = {
        label: 'Project',
        title: project.title,
        line: project.description,
      };
    }
  }
  for (const post of getLocalPosts()) {
    cards[`post-${post.slug}`] = {
      label: 'Writing',
      title: post.title,
      line: post.excerpt,
    };
  }
  return cards;
}

/** The metadata of an article, from its entry in the list of posts. */
export function postMeta(slug: string): Metadata {
  const post = getPostBySlug(slug);
  if (!post) {
    throw new Error(`No post called ${slug}`);
  }
  return shareMeta({
    title: post.title,
    description: post.excerpt,
    path: `/posts/${slug}`,
    card: `post-${slug}`,
    type: 'article',
    publishedTime: post.date,
    keywords: post.tags,
  });
}
