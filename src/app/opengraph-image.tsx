import { ImageResponse } from 'next/og';

export const alt = 'Shakirul Hasan Khan, software engineer';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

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

const ticks = Array.from({ length: TICKS }, (_, position) => ({
  position,
  tall: position % TALL_EVERY === 0,
}));

export default function Image() {
  return new ImageResponse(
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
            fontSize: 22,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: MUTED,
          }}
        >
          shakirul.com
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 56,
            fontSize: 84,
            fontWeight: 600,
            letterSpacing: '-0.02em',
            lineHeight: 1.1,
          }}
        >
          Shakirul Hasan Khan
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
          A short conversation, and the notes it turned into.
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
        {ticks.map((tick) => {
          if (tick.position === PLAYHEAD_AT) {
            return (
              <div
                key={tick.position}
                style={{
                  width: 4,
                  height: 44,
                  borderRadius: 2,
                  background: PEACH,
                }}
              />
            );
          }
          return (
            <div
              key={tick.position}
              style={{
                width: 2,
                height: tick.tall ? TALL : SHORT,
                background: TICK,
              }}
            />
          );
        })}
      </div>
    </div>,
    {
      ...size,
    }
  );
}
