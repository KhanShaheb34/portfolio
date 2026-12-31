import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { allCards, CARD_SIZE, type Card, SITE_NAME } from '@/lib/share';
import { AFTERNOON, type Sky } from '@/lib/sky';
import { hillDots, PAGE_LIGHT } from '@/lib/tea-hills';

const PAGE = '#FBFBFA';
const INK = '#1B1B1F';
const MUTED = '#62646B';

/** The tea hills from the footer, across the bottom of the picture. */
/**
 * Taller than the hills themselves: the sky above the far ridge is nearly
 * empty, and the text sits over it, so the sun has room to clear the ridge.
 */
const HILLS_HEIGHT = 310;
/** An afternoon sun, low over the far ridge, right of where the text ends. */
const SUN: Sky = {
  body: 'sun',
  x: 0.8,
  lift: 0.2,
  palette: AFTERNOON,
  stars: false,
};
const NOT_FOUND = 404;

/** Title sizes: a long title is set smaller so it stays on two lines. */
const TITLE_SIZES = [
  { upTo: 22, size: 80 },
  { upTo: 38, size: 64 },
  { upTo: Number.POSITIVE_INFINITY, size: 54 },
];
/** Two rows of the smaller text. */
const LINE_LIMIT = 92;
/** The smaller text stops short of the sun. */
const LINE_WIDTH = 860;
/** Colours kept when the picture is saved: enough for the dots, a third of the bytes. */
const COLOURS = 128;

/**
 * The hills as an SVG the picture can place as an image: the same dots the
 * footer paints, all of them, worked out once for every card.
 */
let hills = '';
function hillsImage(): string {
  if (!hills) {
    const dots = hillDots(CARD_SIZE.width, HILLS_HEIGHT, PAGE_LIGHT, SUN)
      .map(
        (dot) =>
          `<circle cx="${dot.x.toFixed(1)}" cy="${dot.y.toFixed(1)}" r="${dot.r.toFixed(2)}" fill="${dot.color}"/>`
      )
      .join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_SIZE.width}" height="${HILLS_HEIGHT}" viewBox="0 0 ${CARD_SIZE.width} ${HILLS_HEIGHT}">${dots}</svg>`;
    hills = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  }
  return hills;
}

/** Cut at a word, with an ellipsis, when the line would run past two rows. */
function shorten(text: string): string {
  if (text.length <= LINE_LIMIT) {
    return text;
  }
  const cut = text.slice(0, LINE_LIMIT);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

/** The picture shown when a link to the site is shared: 1200 by 630. */
function picture(card: Card) {
  const size =
    TITLE_SIZES.find((step) => card.title.length <= step.upTo)?.size ?? 0;
  return (
    <div
      style={{
        height: '100%',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        background: PAGE,
        color: INK,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          padding: '44px 96px 0',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 22,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: MUTED,
          }}
        >
          <div style={{ display: 'flex' }}>{card.label}</div>
          {/* Whose page it is, when the title does not already say. */}
          <div style={{ display: 'flex' }}>
            {card.title === SITE_NAME ? '' : SITE_NAME}
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 30,
            fontSize: size,
            fontWeight: 600,
            letterSpacing: '-0.02em',
            lineHeight: 1.1,
          }}
        >
          {card.title}
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 22,
            maxWidth: LINE_WIDTH,
            fontSize: 34,
            lineHeight: 1.35,
            color: MUTED,
          }}
        >
          {shorten(card.line)}
        </div>
      </div>

      {/* biome-ignore lint/performance/noImgElement: next/og draws plain img elements */}
      <img
        alt=""
        height={HILLS_HEIGHT}
        src={hillsImage()}
        style={{ position: 'absolute', left: 0, bottom: 0 }}
        width={CARD_SIZE.width}
      />
    </div>
  );
}

/**
 * Until the next build a picture never changes, so anything in front of the
 * site may keep it: a link preview that is slow to arrive is dropped.
 */
const KEEP =
  'public, max-age=3600, s-maxage=31536000, stale-while-revalidate=86400';

/** One picture per page, made when the site is built. */
export function generateStaticParams() {
  return Object.keys(allCards()).map((name) => ({ name }));
}

/**
 * The finished PNG, as base64 so it can be stored. Drawing takes a second or
 * more; storing it is what makes the build keep each picture.
 */
async function drawn(name: string): Promise<string | null> {
  'use cache';
  const cards = allCards();
  const card = Object.hasOwn(cards, name) ? cards[name] : null;
  if (!card) {
    return null;
  }
  const image = await new ImageResponse(picture(card), CARD_SIZE).arrayBuffer();
  // Thousands of dots make a heavy file; chat apps skip pictures that are.
  const png = await sharp(Buffer.from(image))
    .png({ palette: true, colours: COLOURS, dither: 0 })
    .toBuffer();
  return png.toString('base64');
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  const { name } = await params;
  // Only real names reach the store, so made-up ones cannot fill it.
  const png = Object.hasOwn(allCards(), name) ? await drawn(name) : null;
  if (!png) {
    return new Response('Not found', { status: NOT_FOUND });
  }
  return new Response(new Uint8Array(Buffer.from(png, 'base64')), {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': KEEP },
  });
}
