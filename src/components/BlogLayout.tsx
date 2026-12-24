import Link from 'next/link';
import CheckLine from '@/components/transcript/CheckLine';
import ExternalLink from '@/components/transcript/ExternalLink';
import NoteGroup from '@/components/transcript/NoteGroup';
import NotesPanel from '@/components/transcript/NotesPanel';
import PageFoot from '@/components/transcript/PageFoot';
import PageShell from '@/components/transcript/PageShell';
import Transcript from '@/components/transcript/Transcript';
import { type BlogPostMeta, getNextPost } from '@/lib/blog';
import { formatLongDate } from '@/lib/dates';
import { getProjectBySlug } from '@/lib/projects';
import { pageUrl } from '@/lib/share';

type BlogLayoutProps = {
  post: BlogPostMeta;
  children: React.ReactNode;
};

function listWords(items: string[]): string {
  if (items.length <= 1) {
    return items.join('');
  }
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

export default function BlogLayout({ post, children }: BlogLayoutProps) {
  const postUrl = pageUrl(`/posts/${post.slug}`);
  const next = getNextPost(post.slug);
  const montu = getProjectBySlug('montu-mia');
  const published = formatLongDate(post.date);

  return (
    <PageShell
      foot={
        <PageFoot
          aside={
            <Link href="/posts" prefetch>
              All writing
            </Link>
          }
          next={
            next
              ? { label: next.title, href: `/posts/${next.slug}` }
              : undefined
          }
        />
      }
      label={
        <>
          <Link className="text-muted" href="/posts" prefetch>
            Writing
          </Link>{' '}
          / <time dateTime={post.date}>{published}</time>
        </>
      }
      lede={post.excerpt}
      section="writing"
      title={post.title}
    >
      <Transcript>
        <article className="prose">{children}</article>

        <p className="m-0 text-base text-muted">
          Share on{' '}
          <a
            href={`https://x.com/intent/post?text=${encodeURIComponent(
              post.title
            )}&url=${encodeURIComponent(postUrl)}&via=shaakirul`}
            rel="noopener noreferrer"
            target="_blank"
          >
            X
          </a>
          ,{' '}
          <a
            href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
              postUrl
            )}`}
            rel="noopener noreferrer"
            target="_blank"
          >
            LinkedIn
          </a>
          {' or '}
          <a
            href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
              postUrl
            )}`}
            rel="noopener noreferrer"
            target="_blank"
          >
            Facebook
          </a>
        </p>
      </Transcript>

      <NotesPanel>
        {post.summary?.length ? (
          <NoteGroup label="The short version">
            {post.summary.map((line) => (
              <CheckLine done key={line}>
                {line}
              </CheckLine>
            ))}
          </NoteGroup>
        ) : null}
        {post.analogy ? (
          <NoteGroup label="The analogy">
            <p className="m-0">{post.analogy}</p>
          </NoteGroup>
        ) : null}
        <NoteGroup label="Published">
          <p className="m-0">
            {published}. {post.readingTime}.
            {post.alsoOn?.length ? ` Also on ${listWords(post.alsoOn)}.` : ''}
          </p>
        </NoteGroup>
        {montu?.live ? (
          <NoteGroup label="More like this">
            <ExternalLink href={montu.live}>{montu.title}</ExternalLink>
          </NoteGroup>
        ) : null}
      </NotesPanel>
    </PageShell>
  );
}
