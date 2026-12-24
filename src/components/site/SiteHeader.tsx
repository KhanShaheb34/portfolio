import Link from 'next/link';
import SiteNavigation from './SiteNavigation';
import ThemeToggle from './ThemeToggle';

export type NavKey = 'projects' | 'work' | 'writing' | 'about';

export const NAV_ITEMS: {
  key: NavKey | 'resume';
  label: string;
  href: string;
}[] = [
  { key: 'projects', label: 'Projects', href: '/projects' },
  { key: 'work', label: 'Work', href: '/work' },
  { key: 'writing', label: 'Writing', href: '/posts' },
  { key: 'about', label: 'About', href: '/about' },
  { key: 'resume', label: 'Resume', href: '/resume' },
];

export default function SiteHeader({
  current,
  section,
}: {
  /** Set when this page is the one the menu names. */
  current?: NavKey;
  /** Set when this page is somewhere inside the one the menu names. */
  section?: NavKey;
}) {
  const marked = current ?? section;
  const mark = current ? 'page' : 'true';
  return (
    <header className="flex flex-wrap items-center gap-x-7 phone:gap-x-2 gap-y-1 text-base [reading-flow:flex-visual]">
      <Link
        className="order-1 mr-auto py-2.5 font-semibold no-underline"
        href="/"
        prefetch
      >
        Shakirul Hasan Khan
      </Link>
      <div className="order-3 phone:order-2">
        <ThemeToggle />
      </div>
      <SiteNavigation>
        {NAV_ITEMS.map((item) =>
          item.key === 'resume' ? (
            // The resume is a redirect to a PDF, so it is a plain link.
            <a className="py-2.5 no-underline" href={item.href} key={item.key}>
              {item.label}
            </a>
          ) : (
            <Link
              aria-current={item.key === marked ? mark : undefined}
              className={item.key === marked ? 'py-2.5' : 'py-2.5 no-underline'}
              href={item.href}
              key={item.key}
              prefetch
            >
              {item.label}
            </Link>
          )
        )}
      </SiteNavigation>
    </header>
  );
}
