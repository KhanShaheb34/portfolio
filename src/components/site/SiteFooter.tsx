import { cacheLife } from 'next/cache';
import Link from 'next/link';
import { Suspense } from 'react';
import portfolioData from '@/data/portfolio.json' with { type: 'json' };
import FooterSky from './FooterSky';
import ShootingStar from './ShootingStar';
import SignOff, { SignOffWords } from './SignOff';
import { NAV_ITEMS } from './SiteHeader';
import TeaHills from './TeaHills';

/** Which links from portfolio.json go under "Elsewhere", and what to call them. */
const ELSEWHERE = [
  { icon: 'github', label: 'GitHub' },
  { icon: 'github', label: 'Source code' },
  { icon: 'linkedin', label: 'LinkedIn' },
  { icon: 'twitter', label: 'X' },
  { icon: 'scholar', label: 'Google Scholar' },
  { icon: 'book', label: 'Montu Mia' },
];

const LINK = 'inline-block py-[5px] text-muted no-underline hover:text-hover';
const LIST = 'm-0 flex list-none flex-col gap-0.5 p-0 text-base leading-6';
/**
 * How far the page's content sits from the window edge: the frame's own
 * padding, plus half of whatever the window has beyond the 1180px frame.
 */
const GUTTER =
  'max(clamp(20px, 5vw, 72px), calc((100% - 1180px) / 2 + clamp(20px, 5vw, 72px)))';
/** Captions on the picture. They sit over the hills canvas, which sits over the footer sky. */
const CHIP =
  'absolute bottom-5 z-[2] m-0 rounded-md bg-bg px-2.5 py-1.5 text-[0.8125rem] text-ink leading-[1.125rem]';

/** Cached, so reading the clock does not stop the layout from prerendering. */
// biome-ignore lint/suspicious/useAwait: a "use cache" function has to be async
async function copyrightYear() {
  'use cache';
  // The year only has to be right within a day; no need to rebuild pages every 15 minutes.
  cacheLife('days');
  return new Date().getFullYear();
}

/** Closes every page: a sign-off, two link lists, and the tea hills. */
export default async function SiteFooter() {
  const year = await copyrightYear();
  const elsewhere = ELSEWHERE.flatMap(({ icon, label }) => {
    const link = portfolioData.socialLinks.find(
      (l) => l.icon === icon && (icon !== 'github' || l.text === label)
    );
    return link ? [{ label, href: link.href }] : [];
  });

  return (
    <footer className="flex flex-col bg-bg text-ink">
      <div className="mx-auto w-full max-w-[1180px] px-[clamp(20px,5vw,72px)]">
        <div className="flex flex-wrap items-start justify-between gap-x-[88px] gap-y-12 border-hair border-t pt-16 pb-14">
          <div className="flex min-w-0 max-w-[460px] flex-[1_1_320px] flex-col gap-3">
            {/* The address is not known while a page with an unlisted slug is
                prerendered; such a page is never the home page. */}
            <Suspense fallback={<SignOffWords listened={false} />}>
              <SignOff />
            </Suspense>
            <p className="m-0 text-pretty text-[1.0625rem] text-muted leading-[1.6]">
              If you want to keep the conversation going, write to{' '}
              <a href="mailto:hi@shakirul.com">hi@shakirul.com</a>.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-[clamp(40px,6vw,96px)] gap-y-10">
            <nav
              aria-label="Pages"
              className="flex min-w-[120px] flex-col gap-2.5"
            >
              <h2 className="lab">Pages</h2>
              <ul className={LIST}>
                {NAV_ITEMS.map((item) => (
                  <li key={item.key}>
                    {item.key === 'resume' ? (
                      <a className={LINK} href={item.href}>
                        {item.label}
                      </a>
                    ) : (
                      <Link className={LINK} href={item.href}>
                        {item.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
            <nav
              aria-label="Elsewhere"
              className="flex min-w-[120px] flex-col gap-2.5"
            >
              <h2 className="lab">Elsewhere</h2>
              <ul className={LIST}>
                {elsewhere.map((link) => (
                  <li key={link.label}>
                    <a
                      className={LINK}
                      href={link.href}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
      </div>

      <div className="relative">
        <FooterSky />
        <ShootingStar />
        <TeaHills />
        <p className={CHIP} data-chip="left" style={{ left: GUTTER }}>
          © {year} Shakirul Hasan Khan
        </p>
        <p
          className={`${CHIP} max-[350px]:hidden`}
          data-chip="right"
          style={{ right: GUTTER }}
        >
          Tea hills, Sylhet
        </p>
      </div>
    </footer>
  );
}
