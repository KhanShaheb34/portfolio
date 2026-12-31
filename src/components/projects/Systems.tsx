import { useState } from 'react';

const videos = ['Tea harvest', 'Night train', 'River boats'];
const SLOTS = 2;
const NODES = { viewer: 25, cache: 150, origin: 275 };
const ROW_HEIGHT = 48;
const ROW_CENTER = ROW_HEIGHT / 2;
const initialCache = {
  items: [] as string[],
  hits: 0,
  trips: 0,
  hit: false,
  result: 'Choose a video to trace its first request.',
};

function watch(state: typeof initialCache, video: string) {
  const hit = state.items.includes(video);
  const items = [video, ...state.items.filter((item) => item !== video)];
  const evicted = items.length > SLOTS ? items.pop() : null;
  const result = hit
    ? `Hit. “${video}” was already nearby. The origin can sit this one out.`
    : `Miss. Fetched “${video}” from the origin.${evicted ? ` Replaced “${evicted}”, the least recently watched.` : ''}`;
  return {
    items,
    hit,
    result,
    hits: state.hits + Number(hit),
    trips: state.trips + Number(!hit),
  };
}

export function Cache() {
  const [{ items: cache, hit, result, hits, trips }, update] =
    useState(initialCache);
  return (
    <>
      <p>
        Montu can keep two videos close to his viewers. Request one twice, then
        try the other two.
      </p>
      <div data-line>
        {videos.map((v) => (
          <button
            key={v}
            onClick={() => update((prev) => watch(prev, v))}
            type="button"
          >
            ▷ {v}
          </button>
        ))}
      </div>
      <div data-paper>
        <div className="flex items-center justify-between text-sm">
          <span>Viewer</span>
          <span>Cache</span>
          <span>Origin</span>
        </div>
        <svg aria-hidden="true" className="w-full" viewBox="0 0 300 36">
          <path d="M25 18H275" stroke="var(--line)" strokeDasharray="3 4" />
          {Object.values(NODES).map((x) => (
            <circle cx={x} cy="18" fill="var(--ink)" key={x} r="6" />
          ))}
          {trips + hits > 0 && (
            <g
              key={trips + hits}
              transform={hit ? 'translate(12.5 0) scale(.5 1)' : undefined}
            >
              <circle cx="150" cy="18" data-signal fill="var(--acc)" r="6" />
            </g>
          )}
        </svg>
        <div className="grid grid-cols-2 gap-2">
          {[0, 1].map((i) => (
            <span className="rounded-lg bg-bg p-2 text-center text-sm" key={i}>
              {cache[i] ?? 'Empty slot'}
            </span>
          ))}
        </div>
      </div>
      <output>{result}</output>
      <p data-result>
        {trips} origin {trips === 1 ? 'trip' : 'trips'} · {hits} cache{' '}
        {hits === 1 ? 'hit' : 'hits'}
      </p>
    </>
  );
}

const devices = ['Mac', 'iPhone', 'Web'];
export function Meeting() {
  const [device, setDevice] = useState(devices[0]);
  const [done, setDone] = useState<string[]>([]);
  const tasks = ['Send the release notes', 'Book a team review'];
  return (
    <>
      <p>
        Check off a task, then open the meeting on another device. All three
        share one set of notes.
      </p>
      <div data-line>
        {devices.map((d) => (
          <button
            aria-pressed={device === d}
            key={d}
            onClick={() => setDevice(d)}
            type="button"
          >
            {d}
          </button>
        ))}
      </div>
      <div data-paper>
        <div className="lab mb-3">Design review · {device}</div>
        <p>“I’ll send the release notes today. Can you book a team review?”</p>
        <div className="mt-4 grid gap-2">
          {tasks.map((t) => (
            <button
              aria-pressed={done.includes(t)}
              className="text-left"
              key={t}
              onClick={() =>
                setDone((prev) =>
                  prev.includes(t) ? prev.filter((v) => v !== t) : [...prev, t]
                )
              }
              type="button"
            >
              <span aria-hidden="true">{done.includes(t) ? '☑' : '☐'} </span>
              {t}
            </button>
          ))}
        </div>
      </div>
      <output data-result>
        {device} · Session 042 · {done.length} of {tasks.length} done
      </output>
    </>
  );
}

const commits = [
  ['Merge notes', 'Both lines of work now share a tip.'],
  ['Draw the checkmark', 'notes · CheckLine.tsx · +12 lines'],
  ['Tighten the header', 'main · SiteHeader.tsx · −4 lines'],
  ['Add peach highlights', 'notes · globals.css · +9 lines'],
  ['Start the transcript', 'Common ancestor · Transcript.tsx · +38 lines'],
];
export function Graph() {
  const [merged, setMerged] = useState(false);
  const [selected, select] = useState(1);
  return (
    <>
      <p>
        Select a commit to inspect it. Merge the peach branch to see where the
        histories meet.
      </p>
      <div className="relative grid" data-paper>
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute top-4 left-4"
          height={ROW_HEIGHT * (merged ? commits.length : commits.length - 1)}
          viewBox={merged ? '0 0 64 240' : '0 48 64 192'}
          width="64"
        >
          <path
            d={merged ? 'M12 24V216' : 'M12 120V216'}
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <path
            d={
              merged
                ? 'M12 216 Q12 192 28 192 T44 168 V72 Q44 48 28 48 T12 24'
                : 'M12 216 Q12 192 28 192 T44 168 V72'
            }
            fill="none"
            stroke="var(--acc)"
            strokeWidth="2"
          />
          {commits.map(([name], i) => (
            <circle
              cx={i % 2 ? '44' : '12'}
              cy={ROW_CENTER + ROW_HEIGHT * i}
              fill={i % 2 ? 'var(--acc)' : 'var(--ink)'}
              key={name}
              r={selected === i ? '8' : '5'}
            />
          ))}
        </svg>
        {commits.map(([name], i) =>
          i === 0 && !merged ? null : (
            <div className="h-12 pl-16" key={name}>
              <button
                aria-pressed={selected === i}
                className="!px-2 !py-0 !text-sm h-11 w-full text-left"
                onClick={() => select(i)}
                type="button"
              >
                {name}
              </button>
            </div>
          )
        )}
      </div>
      <output>{commits[selected][1]}</output>
      <div data-line>
        <button
          data-primary
          onClick={() => {
            select(merged ? 1 : 0);
            setMerged(!merged);
          }}
          type="button"
        >
          {merged ? 'Undo merge' : 'Merge notes into main'}
        </button>
      </div>
    </>
  );
}
