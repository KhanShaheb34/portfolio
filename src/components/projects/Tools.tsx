import { useEffect, useState } from 'react';

function Meter({ value }: { value: number }) {
  return (
    <div aria-hidden="true" data-meter>
      <span style={{ width: `${value}%` }} />
    </div>
  );
}

const stories = ['Load balancers', 'Caching videos', 'A Git client'];
const initialClicks = { balancers: 8, cache: 5, git: 3 };
const PERCENT = 100;
export function Analytics() {
  const [counts, setCounts] = useState<number[]>(Object.values(initialClicks));
  const total = counts.reduce((a, b) => a + b, 0);
  const leader = stories.filter((_, i) => counts[i] === Math.max(...counts));
  return (
    <>
      <p>
        Simulate a reader clicking a story in one newsletter issue. Watch its
        share of the clicks change.
      </p>
      <div className="grid gap-4" data-paper>
        <div className="lab">Issue 07 · {total} clicks</div>
        {stories.map((name, i) => {
          const share = Math.round((PERCENT * counts[i]) / total);
          return (
            <div key={name}>
              <div className="mb-2 flex items-center justify-between gap-2">
                <button
                  onClick={() =>
                    setCounts((prev) =>
                      prev.map((count, j) => (j === i ? count + 1 : count))
                    )
                  }
                  type="button"
                >
                  {name}
                </button>
                <span className="font-mono text-sm">
                  {counts[i]} · {share}%
                </span>
              </div>
              <Meter value={share} />
            </div>
          );
        })}
      </div>
      <output>Most clicks · {leader.join(' and ')}</output>
    </>
  );
}

const windows = [
  { label: 'Session', usage: 72, models: { Opus: 36, Sonnet: 20, Haiku: 4 } },
  { label: 'Week', usage: 41, models: { Opus: 85, Sonnet: 98, Haiku: 17 } },
];
const models = ['Opus', 'Sonnet', 'Haiku'] as const;
export function Usage() {
  const [period, setPeriod] = useState(windows[0]);
  const [model, setModel] = useState(0);
  const total = Object.values(period.models).reduce((a, b) => a + b, 0);
  const tokens = period.models[models[model]];
  return (
    <>
      <p>
        Switch the time window, then inspect a model’s share of the sample token
        count.
      </p>
      <div data-line>
        {windows.map((w) => (
          <button
            aria-pressed={w === period}
            key={w.label}
            onClick={() => setPeriod(w)}
            type="button"
          >
            {w.label}
          </button>
        ))}
      </div>
      <div className="grid gap-3" data-paper>
        <div className="flex justify-between">
          <span>{period.label} limit</span>
          <strong>{period.usage}% used</strong>
        </div>
        <Meter value={period.usage} />
        <div className="lab mt-2">Tokens by model</div>
        <div data-line>
          {models.map((m, i) => (
            <button
              aria-pressed={model === i}
              key={m}
              onClick={() => setModel(i)}
              type="button"
            >
              {m}
            </button>
          ))}
        </div>
        <Meter value={(PERCENT * tokens) / total} />
        <output>
          {models[model]} · {tokens}k of {total}k tokens ·{' '}
          {Math.round((PERCENT * tokens) / total)}%
        </output>
      </div>
    </>
  );
}

const target =
  'tea hills drift under a peach sky as the train rolls into sylhet';
const DURATION = 5000;
const STEP = 100;
const SECOND = 1000;
function letterStyle(typed: string, i: number) {
  if (i === typed.length) {
    return 'underline underline-offset-4';
  }
  if (i > typed.length) {
    return 'text-muted';
  }
  return typed[i] === target[i] ? 'bg-hl' : 'text-hover line-through';
}
export function Typing() {
  const [start, setStart] = useState<number | null>(null);
  const [typed, setTyped] = useState('');
  const [left, setLeft] = useState(DURATION);
  const finished = left === 0 || typed === target;
  useEffect(() => {
    if (start === null || finished) {
      return;
    }
    const timer = window.setInterval(
      () => setLeft(Math.max(0, DURATION + start - performance.now())),
      STEP
    );
    return () => window.clearInterval(timer);
  }, [start, finished]);
  const score = Array.from(typed).filter((c, i) => c === target[i]).length;
  return (
    <>
      <p>
        The first letter starts the timer. Match as many characters as you can.
      </p>
      <div data-paper>
        <div
          aria-hidden="true"
          className="mb-4 font-mono text-lg leading-relaxed"
        >
          {Array.from(target).map((c, i) => (
            <span className={letterStyle(typed, i)} key={i}>
              {c}
            </span>
          ))}
        </div>
        <Meter value={(PERCENT * left) / DURATION} />
      </div>
      <input
        aria-label={`Type this line: ${target}`}
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect="off"
        maxLength={target.length}
        onChange={(event) => {
          const now = performance.now();
          if (start !== null && now - start >= DURATION) {
            setLeft(0);
            return;
          }
          if (start === null) {
            setStart(now);
          }
          setTyped(event.target.value);
        }}
        onPaste={(event) => event.preventDefault()}
        placeholder="Start typing…"
        readOnly={finished}
        spellCheck={false}
        value={typed}
      />
      <div className="flex justify-between gap-2">
        <span className="font-mono">{(left / SECOND).toFixed(1)}s</span>
        <output>
          {finished ? 'Final score · ' : ''}
          {score} correct of {typed.length} typed
        </output>
      </div>
      {finished && <p data-result>Use Reset for another round.</p>}
    </>
  );
}
