import Image from 'next/image';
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
  getNextProject,
  getProjectBySlug,
  getProjectSlugs,
  impactLines,
  type Project,
} from '@/lib/projects';

type ProjectPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

const STATUS_TEXT: Record<Project['status'], string> = {
  active: 'Active',
  completed: 'Completed',
  archived: 'Archived',
};

function projectLinks(project: Project): { label: string; href: string }[] {
  const candidates = [
    { label: 'Live', href: project.live },
    { label: 'Demo', href: project.demo },
    { label: 'GitHub', href: project.github },
  ];
  return candidates.flatMap(({ label, href }) =>
    href ? [{ label, href }] : []
  );
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { slug } = await params;
  const project = getProjectBySlug(slug);

  if (!project) {
    notFound();
  }

  const next = getNextProject(slug);
  const links = projectLinks(project);
  const screenshot = project.images.at(0);

  return (
    <PageShell
      badge={project.badge}
      current="projects"
      foot={
        <PageFoot
          aside={
            <Link href="/projects" prefetch>
              All projects
            </Link>
          }
          next={{ label: next.title, href: `/projects/${next.slug}` }}
        />
      }
      label={
        <>
          <Link className="text-muted" href="/projects" prefetch>
            Projects
          </Link>{' '}
          / {project.title}
        </>
      }
      lede={project.description}
      title={project.title}
    >
      <Transcript>
        {screenshot ? (
          <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-hair bg-panel">
            <Image
              alt={`Screenshot of ${project.title}`}
              className="object-cover object-top"
              fill
              priority
              sizes="(max-width: 760px) 100vw, 660px"
              src={screenshot}
            />
          </div>
        ) : null}
        <QA question="What is it?" size="md">
          <p className="m-0">{project.longDescription}</p>
        </QA>
        <QA question="What does it do?" size="md">
          <BulletList items={project.features} />
        </QA>
        {project.challenges.length > 0 ? (
          <QA question="What was hard?" size="md">
            <BulletList items={project.challenges} />
          </QA>
        ) : null}
      </Transcript>

      <NotesPanel>
        <NoteGroup label="Status">
          <p className="m-0">{STATUS_TEXT[project.status]}</p>
        </NoteGroup>
        <NoteGroup label="Stack">
          <p className="m-0">{project.technologies.join(', ')}</p>
        </NoteGroup>
        {project.impact.length > 0 ? (
          <NoteGroup label="What happened">
            {impactLines(project).map((line) => (
              <CheckLine done={line.done} key={line.text}>
                {line.text}
              </CheckLine>
            ))}
          </NoteGroup>
        ) : null}
        {links.length > 0 ? (
          <NoteGroup label="Links">
            {links.map((link) => (
              <ExternalLink href={link.href} key={link.label}>
                {link.label}
              </ExternalLink>
            ))}
          </NoteGroup>
        ) : null}
      </NotesPanel>
    </PageShell>
  );
}

export function generateStaticParams() {
  const slugs = getProjectSlugs();
  return slugs.map((slug) => ({
    slug,
  }));
}

export async function generateMetadata({ params }: ProjectPageProps) {
  const { slug } = await params;
  const project = getProjectBySlug(slug);

  if (!project) {
    return {
      title: 'Project Not Found',
      // The layout says "index"; a page that is not there must not.
      robots: { index: false, follow: false },
    };
  }

  const firstImage = project.images[0];

  return {
    title: `${project.title} | Shakirul Hasan Khan`,
    description: project.description,
    openGraph: {
      title: project.title,
      description: project.description,
      type: 'article',
      ...(firstImage
        ? { images: [{ url: firstImage, alt: project.title }] }
        : {}),
    },
    twitter: {
      card: 'summary_large_image',
      site: '@shaakirul',
      creator: '@shaakirul',
      title: project.title,
      description: project.description,
      ...(firstImage ? { images: [firstImage] } : {}),
    },
  };
}
