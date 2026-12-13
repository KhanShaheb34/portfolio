import type { Metadata } from 'next';
import Link from 'next/link';
import CheckLine from '@/components/transcript/CheckLine';
import ListRow from '@/components/transcript/ListRow';
import PageFoot from '@/components/transcript/PageFoot';
import PageShell from '@/components/transcript/PageShell';
import RichText from '@/components/transcript/RichText';
import { getOrderedProjects, impactLines } from '@/lib/projects';
import { shareMeta } from '@/lib/share';
import { numberWord } from '@/lib/text';

export const metadata: Metadata = shareMeta({
  title: 'Projects',
  description:
    'Things Shakirul Hasan Khan has made: a meeting agent, a book, and the tools he needed that week.',
  path: '/projects',
  card: 'projects',
});

export default function ProjectsPage() {
  const projects = getOrderedProjects();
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
      {projects.map((project) => (
        <ListRow
          key={project.slug}
          notes={
            <>
              <div>
                <h3 className="lab">Stack</h3>
                <div>{project.technologies.join(', ')}</div>
              </div>
              <div className="flex flex-col gap-1.5">
                <h3 className="lab">What happened</h3>
                {impactLines(project).map((line) => (
                  <CheckLine done={line.done} key={line.text}>
                    {line.text}
                  </CheckLine>
                ))}
              </div>
              <Link
                aria-label={`Try the demo and read about ${project.title}`}
                className="needs-scripts"
                href={`/projects/${project.slug}#demo`}
                prefetch
              >
                Try the demo
              </Link>
            </>
          }
        >
          <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
            <h2 className="m-0 font-semibold text-[1.625rem] leading-[1.25] tracking-[-0.01em]">
              <Link
                className="no-underline"
                href={`/projects/${project.slug}`}
                prefetch
              >
                {project.title}
              </Link>
            </h2>
            <span className="lab">{project.badge}</span>
          </div>
          <p className="m-0 text-pretty text-lg leading-[1.6]">
            <RichText
              highlight={project.highlight}
              text={project.description}
            />
          </p>
        </ListRow>
      ))}
    </PageShell>
  );
}
