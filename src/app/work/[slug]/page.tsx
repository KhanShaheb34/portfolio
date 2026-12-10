import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import BulletList from '@/components/transcript/BulletList';
import CheckLine from '@/components/transcript/CheckLine';
import ExternalLink from '@/components/transcript/ExternalLink';
import NoteGroup from '@/components/transcript/NoteGroup';
import NotesPanel from '@/components/transcript/NotesPanel';
import PageFoot from '@/components/transcript/PageFoot';
import PageShell from '@/components/transcript/PageShell';
import QA from '@/components/transcript/QA';
import Transcript from '@/components/transcript/Transcript';
import {
  achievementLines,
  getExperienceBySlug,
  getExperienceSlugs,
  getNextExperience,
} from '@/lib/experiences';
import { shareMeta } from '@/lib/share';

type WorkPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: WorkPageProps): Promise<Metadata> {
  const { slug } = await params;
  const experience = getExperienceBySlug(slug);

  if (!experience) {
    return {
      title: 'Work not found',
      // The layout says "index"; a page that is not there must not.
      robots: { index: false, follow: false },
    };
  }

  return shareMeta({
    title: `${experience.position} at ${experience.company}`,
    description: experience.description,
    path: `/work/${slug}`,
    card: `work-${slug}`,
    type: 'article',
    keywords: experience.technologies,
  });
}

export function generateStaticParams() {
  return getExperienceSlugs().map((slug) => ({
    slug,
  }));
}

export default async function WorkExperiencePage({ params }: WorkPageProps) {
  const { slug } = await params;
  const experience = getExperienceBySlug(slug);

  if (!experience) {
    notFound();
  }

  const next = getNextExperience(slug);

  return (
    <PageShell
      current="work"
      foot={
        <PageFoot
          aside={
            <Link href="/work" prefetch>
              All work
            </Link>
          }
          next={{
            label: `${next.position}, ${next.company}`,
            href: `/work/${next.slug}`,
          }}
        />
      }
      label={
        <>
          <Link className="text-muted" href="/work" prefetch>
            Work
          </Link>{' '}
          / {experience.company}
        </>
      }
      lede={experience.description}
      title={`${experience.position}, ${experience.company}`}
    >
      <Transcript>
        <QA question="What was the job?" size="md">
          <p className="m-0">{experience.longDescription}</p>
        </QA>
        <QA question="What did you do?" size="md">
          <BulletList items={experience.responsibilities} />
        </QA>
      </Transcript>

      <NotesPanel>
        <NoteGroup label="When">
          <p className="m-0">{experience.duration}</p>
        </NoteGroup>
        <NoteGroup label="Where">
          <p className="m-0">{experience.location}</p>
        </NoteGroup>
        <NoteGroup label="Type">
          <p className="m-0">{experience.type}</p>
        </NoteGroup>
        <NoteGroup label="Stack">
          <p className="m-0">{experience.technologies.join(', ')}</p>
        </NoteGroup>
        <NoteGroup label="What happened">
          {achievementLines(experience).map((line) => (
            <CheckLine done={line.done} key={line.text}>
              {line.text}
            </CheckLine>
          ))}
        </NoteGroup>
        {experience.link ? (
          <NoteGroup label="Links">
            <ExternalLink href={experience.link}>
              {experience.company}
            </ExternalLink>
          </NoteGroup>
        ) : null}
      </NotesPanel>
    </PageShell>
  );
}
