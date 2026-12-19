import Link from 'next/link';
import { type Mark, splitPhrases } from '@/lib/text';

type RichTextProps = {
  text: string;
  /** One phrase, or several, to mark in peach. A phrase not in the text is ignored. */
  highlight?: string | string[];
  links?: { phrase: string; href: string }[];
};

export function TextLink({
  href,
  children,
}: {
  href: string;
  children: string;
}) {
  if (href.startsWith('/') && href !== '/resume') {
    return (
      <Link href={href} prefetch>
        {children}
      </Link>
    );
  }
  if (href.startsWith('http')) {
    return (
      <a href={href} rel="noopener noreferrer" target="_blank">
        {children}
      </a>
    );
  }
  return <a href={href}>{children}</a>;
}

/** Plain text with optional highlighted phrases and inline links. */
export default function RichText({ text, highlight, links }: RichTextProps) {
  const phrases =
    typeof highlight === 'string' ? [highlight] : (highlight ?? []);
  const marks: Mark[] = [
    ...phrases.map((phrase) => ({ kind: 'hl' as const, phrase })),
    ...(links ?? []).map((l) => ({ kind: 'link' as const, ...l })),
  ];
  let offset = 0;
  return splitPhrases(text, marks).map((seg) => {
    const key = `${offset}-${seg.kind}`;
    offset += seg.text.length;
    if (seg.kind === 'hl') {
      return (
        <mark className="hl" key={key}>
          {seg.text}
        </mark>
      );
    }
    if (seg.kind === 'link' && seg.href) {
      return (
        <TextLink href={seg.href} key={key}>
          {seg.text}
        </TextLink>
      );
    }
    return <span key={key}>{seg.text}</span>;
  });
}
