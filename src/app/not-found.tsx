import type { Metadata } from 'next';
import Link from 'next/link';
import CheckLine from '@/components/transcript/CheckLine';
import NoteGroup from '@/components/transcript/NoteGroup';
import NotesPanel from '@/components/transcript/NotesPanel';
import PageShell from '@/components/transcript/PageShell';
import QA from '@/components/transcript/QA';
import Transcript from '@/components/transcript/Transcript';
import { NOT_THERE } from '@/lib/share';

export const metadata: Metadata = {
  title: 'Page not found | Shakirul Hasan Khan',
  ...NOT_THERE,
};

const PAGES = [
  { label: 'Home', href: '/' },
  { label: 'Projects', href: '/projects' },
  { label: 'Work', href: '/work' },
  { label: 'Writing', href: '/posts' },
  { label: 'About', href: '/about' },
];

export default function NotFound() {
  return (
    <PageShell
      label="404"
      lede="No. Nothing lives at this address."
      title="Is this page here?"
    >
      <Transcript>
        <QA question="What happened?">
          <p className="m-0">
            Either the link was mistyped, or{' '}
            <mark className="hl">the page moved when I rebuilt the site</mark>.
            The conversation, the projects and the writing are all still here.
          </p>
        </QA>
        <QA question="Where should I go?">
          <p className="m-0">
            Start from{' '}
            <Link href="/" prefetch>
              the conversation
            </Link>
            . If you followed a link from somewhere else and it should have
            worked, tell me at{' '}
            <a href="mailto:hi@shakirul.com">hi@shakirul.com</a>.
          </p>
        </QA>
      </Transcript>

      <NotesPanel>
        <NoteGroup label="Checked">
          <CheckLine done={false}>A page at this address</CheckLine>
          {PAGES.map((page) => (
            <CheckLine done key={page.href}>
              <Link href={page.href} prefetch>
                {page.label}
              </Link>
            </CheckLine>
          ))}
        </NoteGroup>
      </NotesPanel>
    </PageShell>
  );
}
