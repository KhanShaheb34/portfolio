import Link from 'next/link';
import type { ReactNode } from 'react';
import type { SegState } from '@/lib/conversation';
import { linkAddresses, type Mark, splitPhrases, wordPieces } from '@/lib/text';

type RichTextProps = {
  text: string;
  /** One phrase, or several, to mark in peach. A phrase not in the text is ignored. */
  highlight?: string | string[];
  links?: { phrase: string; href: string }[];
  /** Also link any web address written out in the text, as an answer may. */
  addresses?: boolean;
  /**
   * One state per word of `text`, split on spaces: each word is then its own
   * span and arrives by itself. Left out, the text is rendered whole.
   */
  words?: SegState[];
};

export function TextLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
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
export default function RichText({
  text,
  highlight,
  links,
  addresses,
  words,
}: RichTextProps) {
  const phrases =
    typeof highlight === 'string' ? [highlight] : (highlight ?? []);
  const marks: Mark[] = [
    ...phrases.map((phrase) => ({ kind: 'hl' as const, phrase })),
    ...(links ?? []).map((l) => ({ kind: 'link' as const, ...l })),
  ];
  const cut = splitPhrases(text, marks);
  const segments = addresses ? linkAddresses(cut) : cut;
  const pieces = words ? wordPieces(segments) : null;
  let offset = 0;
  return segments.map((seg, index) => {
    const key = `${offset}-${seg.kind}`;
    let at = offset;
    offset += seg.text.length;
    const inside =
      pieces?.at(index)?.map((piece) => {
        const pieceKey = `${at}-w`;
        at += piece.text.length;
        if (piece.word === null) {
          return piece.text;
        }
        return (
          <span
            data-seg
            data-state={words?.at(piece.word) ?? 'f'}
            data-word
            key={pieceKey}
          >
            {piece.text}
          </span>
        );
      }) ?? seg.text;
    if (seg.kind === 'hl') {
      return (
        <mark className="hl" key={key}>
          {inside}
        </mark>
      );
    }
    if (seg.kind === 'link' && seg.href) {
      return (
        <TextLink href={seg.href} key={key}>
          {inside}
        </TextLink>
      );
    }
    return <span key={key}>{inside}</span>;
  });
}
