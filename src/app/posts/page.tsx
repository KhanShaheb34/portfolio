import type { Metadata } from 'next';
import Link from 'next/link';
import CheckLine from '@/components/transcript/CheckLine';
import ExternalLink from '@/components/transcript/ExternalLink';
import NoteGroup from '@/components/transcript/NoteGroup';
import NotesPanel from '@/components/transcript/NotesPanel';
import PageFoot from '@/components/transcript/PageFoot';
import PageShell from '@/components/transcript/PageShell';
import RichText from '@/components/transcript/RichText';
import Transcript from '@/components/transcript/Transcript';
import portfolioData from '@/data/portfolio.json' with { type: 'json' };
import { getAllPosts, kindLabel } from '@/lib/blog';
import { formatShortDate, formatYear } from '@/lib/dates';
import { getProjectBySlug, impactLines } from '@/lib/projects';

export const metadata: Metadata = {
  title: 'Writing | Shakirul Hasan Khan',
  description:
    'System design, mostly, and the occasional question that confused me.',
};

const FIRST_SENTENCE = /^[^.]*\./;

export default function PostsPage() {
  const posts = getAllPosts();
  const montu = getProjectBySlug('montu-mia');
  const paper = portfolioData.academic.research.at(0);

  return (
    <PageShell
      current="writing"
      foot={
        <PageFoot
          aside={<a href="mailto:hi@shakirul.com">hi@shakirul.com</a>}
          next={{ label: 'Tell me about yourself.', href: '/about' }}
        />
      }
      label="Writing"
      lede="System design, mostly, and the occasional question that confused me. As a story where I can."
      title="What do you write about?"
    >
      <Transcript>
        {posts.map((post) => (
          <article className="flex flex-wrap gap-x-5 gap-y-1.5" key={post.slug}>
            <span className="lab flex-[0_0_100px] pt-1.5">
              {post.kind === 'book'
                ? formatYear(post.date)
                : formatShortDate(post.date)}
            </span>
            <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-1.5">
              <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
                <h2 className="m-0 font-semibold text-[1.375rem] leading-[1.3]">
                  {post.externalUrl ? (
                    <a
                      className="no-underline"
                      href={post.externalUrl}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      {post.title}
                    </a>
                  ) : (
                    <Link
                      className="no-underline"
                      href={`/posts/${post.slug}`}
                      prefetch
                    >
                      {post.title}
                    </Link>
                  )}
                </h2>
                <span className="lab">{kindLabel(post.kind)}</span>
              </div>
              <p className="m-0 text-pretty text-lg leading-[1.6]">
                <RichText highlight={post.highlight} text={post.excerpt} />
              </p>
            </div>
          </article>
        ))}
      </Transcript>

      <NotesPanel>
        {montu ? (
          <NoteGroup label="Montu Mia so far">
            {impactLines(montu).map((line) => (
              <CheckLine done={line.done} key={line.text}>
                {line.text}
              </CheckLine>
            ))}
          </NoteGroup>
        ) : null}
        {montu?.live ? (
          <NoteGroup label="Where it goes out">
            <p className="m-0">
              <ExternalLink href={montu.live}>montumia.com</ExternalLink>, and a
              LinkedIn newsletter
            </p>
          </NoteGroup>
        ) : null}
        {paper ? (
          <NoteGroup label="Research">
            <ExternalLink href={paper.url}>{paper.title}</ExternalLink>
            <p className="m-0 text-muted">
              {paper.description.match(FIRST_SENTENCE)?.at(0) ??
                paper.description}
            </p>
          </NoteGroup>
        ) : null}
      </NotesPanel>
    </PageShell>
  );
}
