// Blog utilities for MDX posts in app directory
const posts: PostEntry[] = [
  {
    slug: 'montu-mia-system-design',
    title: "Montu Mia's System Design",
    date: '2026-01-01',
    excerpt:
      'System design as a story. Bengali first, English second. 3,000+ subscribers, 30,000+ visitors, 125,000+ page views.',
    tags: ['System Design', 'Bengali', 'Newsletter', 'Book'],
    author: 'Shakirul Hasan Khan',
    readingTime: 'Weekly',
    kind: 'book',
    externalUrl: 'https://montumia.com',
    highlight: 'System design as a story',
  },
  {
    slug: 'confusion-about-load-balancers',
    title: 'I confused myself thinking about Load Balancers',
    date: '2025-11-25',
    excerpt:
      'I mixed up load balancers and DNS. This is me drawing the path until it made sense.',
    tags: [
      'System Design',
      'Load Balancer',
      'DNS',
      'Networking',
      'Architecture',
    ],
    author: 'Shakirul Hasan Khan',
    readingTime: '3 min read',
    kind: 'post',
    highlight: 'load balancers and DNS',
    summary: [
      'DNS picks the datacenter',
      'The load balancer picks the server inside it',
      'You need both',
    ],
    analogy:
      'DNS is the GPS that gets you to the hospital. The load balancer is the reception desk that finds you a free doctor.',
    alsoOn: ['Substack', 'LinkedIn'],
  },
  {
    slug: 'mermaid-diagrams-demo',
    title: 'Visualizing Complex Concepts with Mermaid Diagrams',
    date: '2025-11-15',
    excerpt:
      'Mermaid diagrams in an MDX post. Flowcharts and sequence diagrams without leaving the file.',
    tags: ['diagrams', 'visualization', 'documentation', 'mermaid'],
    author: 'Shakirul Hasan Khan',
    readingTime: '8 min read',
    hidden: true,
    kind: 'post',
  },
  {
    slug: 'why-not-px',
    title: 'Why Should You Not Use px?',
    date: '2024-01-10',
    excerpt:
      "Fixed px sizes don't follow the root font size. rem does. em follows its parent.",
    tags: ['css', 'ui', 'design', 'guidelines'],
    author: 'Shakirul Hasan Khan',
    readingTime: '10 min read',
    kind: 'post',
    summary: [
      "px ignores the reader's font size and zoom",
      'rem follows the root font size, em follows the parent',
      'ch, vh and vw size things by the text and the screen',
    ],
  },
  {
    slug: 'instagram-system-breakdown',
    title: 'Instagram System Breakdown: How they handle 2B users?',
    date: '2025-11-16',
    excerpt:
      'A 1 hour 40 minute talk on how Instagram serves about 2 billion people.',
    tags: ['system-design', 'scalability', 'distributed-systems', 'case-study'],
    author: 'Shakirul Hasan Khan',
    readingTime: '1h 40m',
    kind: 'video',
    externalUrl: 'https://interactivecares.com/recorded-events/502',
  },
];

type PostKind = 'post' | 'video' | 'book';

type PostExtras = {
  /** A phrase from `excerpt` to mark in peach on the writing list. */
  highlight?: string;
  /** "The short version" in the article notes. The block is hidden when absent. */
  summary?: string[];
  /** "The analogy" in the article notes. Hidden when absent. */
  analogy?: string;
  /** Other places the piece was published, shown after the date. */
  alsoOn?: string[];
};

export type BlogPostMeta = PostExtras & {
  slug: string;
  title: string;
  date: string;
  excerpt: string;
  tags: string[];
  author: string;
  readingTime: string;
  kind: PostKind;
  externalUrl?: string;
};

export type BlogPost = BlogPostMeta & { content: string };

type PostEntry = BlogPostMeta & { hidden?: boolean };

const byNewest = (a: BlogPostMeta, b: BlogPostMeta) =>
  a.date < b.date ? 1 : -1;

function toMeta({ hidden: _hidden, ...meta }: PostEntry): BlogPostMeta {
  return meta;
}

/** Visible entries, newest first. */
export function getAllPosts(): BlogPostMeta[] {
  return posts
    .filter((post) => !post.hidden)
    .map(toMeta)
    .sort(byNewest);
}

export function getPostBySlug(slug: string): BlogPost | null {
  const post = posts.find((p) => p.slug === slug);
  if (!post) {
    return null;
  }

  return {
    ...toMeta(post),
    content: '', // Content is now in MDX files
  };
}

export function getPostSlugs(): string[] {
  return posts.map((post) => post.slug);
}

const KIND_LABELS = { post: 'Post', video: 'Talk', book: 'Book' } as const;

export function kindLabel(kind: PostKind): 'Post' | 'Talk' | 'Book' {
  return KIND_LABELS[kind];
}

/**
 * The next older article on this site after `slug`, wrapping to the newest.
 * Null when there is no other article to go to.
 */
export function getNextPost(slug: string): BlogPostMeta | null {
  const current = posts.find((post) => post.slug === slug);
  const others = getAllPosts().filter(
    (post) => post.kind === 'post' && post.slug !== slug
  );
  if (!current) {
    return others.at(0) ?? null;
  }
  return (
    others.find((post) => post.date < current.date) ?? others.at(0) ?? null
  );
}
