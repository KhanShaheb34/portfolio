import { ImageResponse } from 'next/og';
import { allCards, CARD_SIZE, type Card, SITE_NAME } from '@/lib/share';

const PAGE = '#FBFBFA';
const INK = '#1B1B1F';
const MUTED = '#62646B';
const PEACH = '#EE8155';
const TICK = 'rgba(27, 27, 31, 0.28)';

const TICKS = 61;
const TALL_EVERY = 5;
const PLAYHEAD_AT = 22;
const TALL = 22;
const SHORT = 12;
const NOT_FOUND = 404;

/** Title sizes: a long title is set smaller so it stays on two lines. */
const TITLE_SIZES = [
  { upTo: 22, size: 84 },
  { upTo: 38, size: 68 },
  { upTo: Number.POSITIVE_INFINITY, size: 56 },
];
const LINE_LIMIT = 120;

const ticks = Array.from({ length: TICKS }, (_, position) => ({
  position,
  tall: position % TALL_EVERY === 0,
}));

/** Cut at a word, with an ellipsis, when the line would run past three rows. */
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
        justifyContent: 'space-between',
        padding: '84px 96px 88px',
        background: PAGE,
        color: INK,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column' }}>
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
            marginTop: 56,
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
            marginTop: 28,
            fontSize: 38,
            lineHeight: 1.35,
            color: MUTED,
          }}
        >
          {shorten(card.line)}
        </div>
      </div>

      {/* Tick ruler with the peach playhead, as on the home page. */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          height: 44,
        }}
      >
        {ticks.map((tick) =>
          tick.position === PLAYHEAD_AT ? (
            <div
              key={tick.position}
              style={{
                width: 4,
                height: 44,
                borderRadius: 2,
                background: PEACH,
              }}
            />
          ) : (
            <div
              key={tick.position}
              style={{
                width: 2,
                height: tick.tall ? TALL : SHORT,
                background: TICK,
              }}
            />
          )
        )}
      </div>
    </div>
  );
}

/** One picture per page, made when the site is built. */
export function generateStaticParams() {
  return Object.keys(allCards()).map((name) => ({ name }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  const { name } = await params;
  const cards = allCards();
  const card = Object.hasOwn(cards, name) ? cards[name] : null;
  if (!card) {
    return new Response('Not found', { status: NOT_FOUND });
  }
  return new ImageResponse(picture(card), CARD_SIZE);
}
