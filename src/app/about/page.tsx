import type { Metadata } from 'next';
import CheckLine from '@/components/transcript/CheckLine';
import ExternalLink from '@/components/transcript/ExternalLink';
import NoteGroup from '@/components/transcript/NoteGroup';
import NotesPanel from '@/components/transcript/NotesPanel';
import PageFoot from '@/components/transcript/PageFoot';
import PageShell from '@/components/transcript/PageShell';
import QA from '@/components/transcript/QA';
import RichText from '@/components/transcript/RichText';
import Transcript from '@/components/transcript/Transcript';
import portfolioData from '@/data/portfolio.json' with { type: 'json' };

const TITLE = 'About | Shakirul Hasan Khan';
const DESCRIPTION =
  'Where Shakirul Hasan Khan studied, what he published, what he teaches, and how to reach him.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  // A page's own block replaces the site-wide one, so a shared link to this
  // page shows this page's title and address, not the home page's.
  openGraph: {
    type: 'profile',
    url: 'https://shakirul.com/about',
    title: TITLE,
    description: DESCRIPTION,
    siteName: 'Shakirul Hasan Khan',
  },
  twitter: {
    card: 'summary_large_image',
    site: '@shaakirul',
    creator: '@shaakirul',
    title: TITLE,
    description: DESCRIPTION,
  },
};

// One phrase to mark in peach per answer. A phrase that is not in the text is
// simply not marked, so a copy edit in portfolio.json cannot break the page.
const HIGHLIGHT = {
  intro: 'software engineer from Bangladesh',
  study: 'Shahjalal University of Science & Technology',
  paper: 'BnPC',
  teach: 'Python and system design',
  hobbies: 'ambigrams',
};

const SENTENCE_END = /[.?!]$/;
const FIRST_SENTENCE = /^[^.]*\./;

/** Ends a fragment with a full stop unless it already ends a sentence. */
function sentence(text: string): string {
  return SENTENCE_END.test(text) ? text : `${text}.`;
}

function firstSentence(text: string): string {
  return text.match(FIRST_SENTENCE)?.at(0) ?? text;
}

export default function AboutPage() {
  const { intro, academic, socialLinks, hobbies, interests } = portfolioData;
  const { education, research, teaching, certifications } = academic;
  const email = socialLinks.find((link) => link.href.startsWith('mailto:'));
  // The source-code link is for the footer of the repo, not a way to reach me.
  const reach = socialLinks.filter((link) => link.text !== 'Source code');

  return (
    <PageShell
      current="about"
      foot={
        <PageFoot
          aside={<a href="/resume">Resume</a>}
          next={{ prefix: 'Back to ', label: 'the conversation', href: '/' }}
        />
      }
      label="About"
      lede="The longer version: where I studied, what I published, what I teach, and what I do when I'm not shipping."
      title="Tell me about yourself."
    >
      <Transcript>
        <QA question="The short version?">
          {intro.paragraphs.map((paragraph) => (
            <p className="m-0" key={paragraph}>
              <RichText highlight={HIGHLIGHT.intro} text={paragraph} />
            </p>
          ))}
        </QA>

        <QA question="Where did you study?">
          <p className="m-0">
            <RichText
              highlight={HIGHLIGHT.study}
              text={`${education.institution}. ${sentence(education.degree)} ${education.details}`}
            />
          </p>
        </QA>

        <QA question="Have you published anything?">
          {research.map((paper) => (
            <p className="m-0" key={paper.url}>
              <RichText
                highlight={HIGHLIGHT.paper}
                text={`${sentence(paper.title)} ${paper.description}`}
              />
            </p>
          ))}
        </QA>

        <QA question="Do you teach?">
          <p className="m-0">
            <RichText
              highlight={HIGHLIGHT.teach}
              text={teaching
                .map(
                  (item) =>
                    `${item.title} at ${item.institution}. ${item.details}`
                )
                .join(' ')}
            />
          </p>
        </QA>

        <QA question="And when you're not working?">
          <p className="m-0">
            <RichText
              highlight={HIGHLIGHT.hobbies}
              links={hobbies.flatMap((hobby) =>
                hobby.href ? [{ phrase: hobby.title, href: hobby.href }] : []
              )}
              text={hobbies
                .map((hobby) =>
                  sentence(`${hobby.title}: ${hobby.description}`)
                )
                .join(' ')}
            />
          </p>
        </QA>

        <QA question="How do I reach you?">
          <p className="m-0">
            I'm usually building something. A product, a chapter of Montu Mia,
            or a tool I needed the week before. If you want to talk about a
            project or system design in Bengali
            {email ? (
              <>
                , say hi at <a href={email.href}>{email.text}</a>.
              </>
            ) : (
              ', say hi.'
            )}
          </p>
        </QA>
      </Transcript>

      <NotesPanel>
        <NoteGroup label="Education">
          <p className="m-0">
            {education.degree}, {education.institution}.
          </p>
          <p className="m-0 text-muted">{education.details}</p>
        </NoteGroup>

        <NoteGroup label="Paper">
          {research.map((paper) => (
            <div className="flex flex-col gap-1.5" key={paper.url}>
              <ExternalLink href={paper.url}>{paper.title}</ExternalLink>
              <p className="m-0 text-muted">
                {firstSentence(paper.description)}
              </p>
            </div>
          ))}
        </NoteGroup>

        <NoteGroup label="Teaching">
          {teaching.map((item) => (
            <CheckLine done key={`${item.title}-${item.institution}`}>
              {item.title}, {item.institution}
            </CheckLine>
          ))}
        </NoteGroup>

        <NoteGroup label="Certificates and awards">
          {certifications.map((item) => (
            <CheckLine done key={item}>
              {item}
            </CheckLine>
          ))}
        </NoteGroup>

        <NoteGroup label="Interests">
          {interests.map((interest) => (
            <p className="m-0" key={interest.title}>
              {interest.title}: {interest.description}
            </p>
          ))}
        </NoteGroup>

        <NoteGroup label="Reach">
          <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
            {reach.map((link) => (
              <li key={link.href}>
                {link.href.startsWith('mailto:') ? (
                  <a href={link.href}>{link.text}</a>
                ) : (
                  <ExternalLink href={link.href}>{link.text}</ExternalLink>
                )}
              </li>
            ))}
          </ul>
        </NoteGroup>
      </NotesPanel>
    </PageShell>
  );
}
