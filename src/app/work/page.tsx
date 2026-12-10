import type { Metadata } from 'next';
import Link from 'next/link';
import CheckLine from '@/components/transcript/CheckLine';
import ListRow from '@/components/transcript/ListRow';
import PageFoot from '@/components/transcript/PageFoot';
import PageShell from '@/components/transcript/PageShell';
import RichText from '@/components/transcript/RichText';
import {
  achievementLines,
  firstYear,
  getAllExperiences,
} from '@/lib/experiences';
import { shareMeta } from '@/lib/share';
import { numberWord } from '@/lib/text';

export const metadata: Metadata = shareMeta({
  title: 'Work',
  description:
    'Where Shakirul Hasan Khan has worked, and what shipped at each place.',
  path: '/work',
  card: 'work',
});

export default function WorkPage() {
  const roles = getAllExperiences();
  const count = numberWord(roles.length, { capital: true });

  return (
    <PageShell
      current="work"
      foot={
        <PageFoot
          aside={<a href="/resume">Resume</a>}
          next={{ label: 'Tell me about yourself.', href: '/about' }}
        />
      }
      label="Work"
      layout="rows"
      lede={`${count} roles since ${firstYear()}. Each one in a sentence or two on the left, with what I shipped noted on the right.`}
      title="Where have you worked?"
    >
      {roles.map((role) => (
        <ListRow
          key={role.slug}
          notes={
            <>
              <div className="flex flex-col gap-1.5">
                {achievementLines(role).map((line) => (
                  <CheckLine done={line.done} key={line.text}>
                    {line.text}
                  </CheckLine>
                ))}
              </div>
              <Link
                aria-label={`Read the full write-up on ${role.company}`}
                className="ml-6"
                href={`/work/${role.slug}`}
                prefetch
              >
                Read the full write-up
              </Link>
            </>
          }
        >
          <p className="lab">{role.duration}</p>
          <h2 className="m-0 font-semibold text-[1.375rem] leading-[1.3]">
            <Link className="no-underline" href={`/work/${role.slug}`} prefetch>
              {role.position}, {role.company}
            </Link>
          </h2>
          <p className="m-0 text-pretty text-lg leading-[1.6]">
            <RichText highlight={role.highlight} text={role.description} />
          </p>
        </ListRow>
      ))}
    </PageShell>
  );
}
