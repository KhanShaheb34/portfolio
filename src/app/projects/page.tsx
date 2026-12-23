import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import CheckLine from '@/components/transcript/CheckLine';
import ListRow from '@/components/transcript/ListRow';
import PageFoot from '@/components/transcript/PageFoot';
import PageShell from '@/components/transcript/PageShell';
import RichText from '@/components/transcript/RichText';
import {
  getOrderedProjects,
  impactLines,
  type ProjectWithSlug,
} from '@/lib/projects';
import { shareMeta } from '@/lib/share';
import { numberWord, shotName } from '@/lib/text';

export const metadata: Metadata = shareMeta({
  title: 'Projects',
  description:
    'Things Shakirul Hasan Khan has made: a meeting agent, a book, and the tools he needed that week.',
  path: '/projects',
  card: 'projects',
});

export default function ProjectsPage() {
  const projects = getOrderedProjects();
  const top = projects.filter((project) => project.top);
  const rest = projects.filter((project) => !project.top);
  const count = numberWord(projects.length, { capital: true });

  return (
    <PageShell
      current="projects"
      foot={
        <PageFoot
          aside={<a href="mailto:hi@shakirul.com">hi@shakirul.com</a>}
          next={{ label: 'Where have you worked?', href: '/work' }}
        />
      }
      label="Projects"
      layout="rows"
      lede={`${count} things so far. One is my job, one is a book, and the rest are tools I needed that week. Try a small demo on each project page.`}
      title="What have you made?"
    >
      {top.map((project, index) => (
        <ProjectRow first={index === 0} key={project.slug} project={project} />
      ))}
      <p className="lab m-0 border-hair border-t pt-8">
        {`The other ${numberWord(rest.length)}`}
      </p>
      {rest.map((project) => (
        <ProjectRow key={project.slug} project={project} />
      ))}
    </PageShell>
  );
}

/** One project. The top ones are larger and open with a screenshot. */
function ProjectRow({
  project,
  first = false,
}: {
  project: ProjectWithSlug;
  /** The first screenshot is the largest thing above the fold. */
  first?: boolean;
}) {
  const { slug, title, top } = project;
  const shot = top ? project.images.at(0) : undefined;
  // What has not happened yet is on the project's own page.
  const lines = impactLines(project).filter((line) => line.done || !top);
  return (
    <ListRow
      notes={
        <>
          <div>
            <h3 className="lab">Stack</h3>
            <div>{project.technologies.join(', ')}</div>
          </div>
          <div className="flex flex-col gap-1.5">
            <h3 className="lab">What happened</h3>
            {lines.map((line) => (
              <CheckLine done={line.done} key={line.text}>
                {line.text}
              </CheckLine>
            ))}
          </div>
          <Link
            aria-label={`Try the demo and read about ${title}`}
            className="needs-scripts"
            href={`/projects/${slug}#demo`}
            prefetch
          >
            Try the demo
          </Link>
        </>
      }
    >
      {/* The title's link covers the screenshot too, so there is one link. */}
      <div className="group relative flex flex-col gap-5">
        {shot ? (
          <span className="relative block aspect-[16/10] overflow-hidden rounded-lg border border-hair bg-panel group-hover:border-ink">
            <Image
              alt={`${title} ${shotName(shot)}`}
              className="object-contain"
              fill
              preload={first}
              sizes="(max-width:760px) 95vw, 660px"
              src={shot}
            />
          </span>
        ) : null}
        <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
          <h2
            className={`m-0 font-semibold leading-[1.25] tracking-[-0.01em] ${top ? 'text-[2rem]' : 'text-[1.375rem]'}`}
          >
            <Link
              className={`no-underline ${shot ? 'after:absolute after:inset-0' : ''}`}
              href={`/projects/${slug}`}
              prefetch
            >
              {title}
            </Link>
          </h2>
          <span className="lab">{project.badge}</span>
        </div>
      </div>
      <p
        className={`m-0 text-pretty leading-[1.6] ${top ? 'text-[1.1875rem]' : 'text-[1.0625rem]'}`}
      >
        <RichText highlight={project.highlight} text={project.description} />
      </p>
    </ListRow>
  );
}
