import Link from 'next/link';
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

export default function SiteHeader({ current }: { current?: NavKey }) {
  // On a phone the look button sits before the links. reading-flow makes the
  // Tab order follow what is seen (Chromium only so far; elsewhere the order
  // stays name, links, button).
  return (
    <header className="flex flex-wrap items-center gap-x-7 gap-y-1 text-base [reading-flow:flex-visual]">
      <Link
        className="order-1 mr-auto py-2.5 font-semibold no-underline"
        href="/"
        prefetch
      >
        Shakirul Hasan Khan
      </Link>
      <nav
        aria-label="Site"
        className="order-2 phone:order-3 flex phone:w-full flex-wrap items-center phone:justify-between gap-x-7 phone:gap-x-1 gap-y-1 phone:text-[clamp(0.8125rem,4vw,0.9375rem)]"
      >
        {NAV_ITEMS.map((item) =>
          item.key === 'resume' ? (
            // The resume is a redirect to a PDF, so it is a plain link.
            <a className="py-2.5 no-underline" href={item.href} key={item.key}>
              {item.label}
            </a>
          ) : (
            <Link
              aria-current={item.key === current ? 'page' : undefined}
              className={
                item.key === current ? 'py-2.5' : 'py-2.5 no-underline'
              }
              href={item.href}
              key={item.key}
              prefetch
            >
              {item.label}
            </Link>
          )
        )}
      </nav>
      <div className="order-3 phone:order-2">
        <ThemeToggle />
      </div>
    </header>
  );
}
