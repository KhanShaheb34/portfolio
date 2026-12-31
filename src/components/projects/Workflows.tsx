import { useState } from 'react';

const contacts = ['Dr. Alam', 'Dr. Lee', 'Dr. Chen'];
const stages = ['Draft', 'Sent', 'Replied'];
const initialStages = ['Sent', 'Draft', 'Replied'];
export function Outreach() {
  const [status, setStatus] = useState(initialStages);
  const [waiting, toggle] = useState(false);
  const count = status.filter((s) => s === 'Sent').length;
  return (
    <>
      <p>
        Update a sample thread, then filter for professors who haven’t replied.
        No emails go out.
      </p>
      <div data-line>
        <button
          aria-pressed={!waiting}
          onClick={() => toggle(false)}
          type="button"
        >
          All threads
        </button>
        <button
          aria-pressed={waiting}
          onClick={() => toggle(true)}
          type="button"
        >
          Awaiting reply ({count})
        </button>
      </div>
      <div className="grid gap-3" data-paper>
        {contacts.map((name, index) =>
          waiting && status[index] !== 'Sent' ? null : (
            <div
              className="flex flex-wrap items-center justify-between gap-1"
              key={name}
            >
              <span>{name}</span>
              <select
                aria-label={`Status for ${name}`}
                onChange={(event) =>
                  setStatus(
                    status.map((s, i) => (i === index ? event.target.value : s))
                  )
                }
                value={status[index]}
              >
                {stages.map((stage) => (
                  <option key={stage}>{stage}</option>
                ))}
              </select>
            </div>
          )
        )}
        {waiting && !count && <output>You’re all caught up.</output>}
      </div>
    </>
  );
}

const examples = [
  {
    text: 'Show recent commits',
    command: 'git log --oneline -n',
    lines: [
      '7fe91d2 Draw the hills',
      '52a01ad Add notes',
      '3b50f44 Record the intro',
      '1c05aa2 Set the type',
    ],
  },
  {
    text: 'Read the start of a file',
    command: 'head -n',
    arg: 'README.md',
    lines: [
      '# Portfolio',
      '',
      'A conversation with Shakirul.',
      'Built with Next.js.',
    ],
  },
];
export function Command() {
  const [example, setExample] = useState(examples[0]);
  const [lines, setLines] = useState(2);
  const [ran, run] = useState(false);
  return (
    <>
      <p>
        Choose a request and edit the line count. The terminal only simulates
        output here.
      </p>
      <div data-line>
        {examples.map((item) => (
          <button
            aria-pressed={example === item}
            key={item.text}
            onClick={() => {
              setExample(item);
              run(false);
            }}
            type="button"
          >
            {item.text}
          </button>
        ))}
      </div>
      <div className="rounded-lg bg-ink p-4 font-mono text-bg text-sm">
        <span className="opacity-70">$ </span>
        {example.command} {lines} {example.arg}
        {ran && (
          <output className="mt-3 whitespace-pre-wrap">
            {example.lines.slice(0, lines).join('\n')}
          </output>
        )}
      </div>
      <div data-line>
        <select
          aria-label="Lines to show"
          onChange={(e) => {
            setLines(Number(e.target.value));
            run(false);
          }}
          value={lines}
        >
          {example.lines.map((_, i) => (
            <option key={i} value={i + 1}>
              {i + 1} {i ? 'lines' : 'line'}
            </option>
          ))}
        </select>
        <button data-primary onClick={() => run(true)} type="button">
          Run example
        </button>
      </div>
    </>
  );
}

const original = 'Worked on making the app faster.';
const versions = ['Reduced app startup time', 'Cut the time to open the app'];
const INITIAL_SECONDS = 4;
export function Resume() {
  const [action, setAction] = useState(versions[0]);
  const [before, setBefore] = useState(INITIAL_SECONDS);
  const [after, setAfter] = useState(2);
  const [saved, setSaved] = useState<string[]>([]);
  const bullet = `${action} from ${before}s to ${after}s.`;
  const savedAlready = saved.includes(bullet);
  return (
    <>
      <p>
        “{original}” Give the reader a concrete result. Adjust the numbers to
        compare drafts.
      </p>
      <select
        aria-label="Opening phrase"
        onChange={(e) => setAction(e.target.value)}
        value={action}
      >
        {versions.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
      <div className="grid grid-cols-2 gap-4">
        <label>
          Before · {before}s
          <input
            max="10"
            min="3"
            onChange={(e) => {
              const value = Number(e.target.value);
              setBefore(value);
              setAfter(Math.min(after, value - 1));
            }}
            type="range"
            value={before}
          />
        </label>
        <label>
          After · {after}s
          <input
            max={before - 1}
            min="1"
            onChange={(e) => setAfter(Number(e.target.value))}
            type="range"
            value={after}
          />
        </label>
      </div>
      <output data-paper>• {bullet}</output>
      <div data-line>
        <button
          data-primary
          disabled={savedAlready}
          onClick={() => setSaved([...saved, bullet])}
          type="button"
        >
          {savedAlready ? 'Saved' : 'Save draft'}
        </button>
      </div>
      {saved.length > 0 && (
        <ol className="list-decimal pl-6 text-sm">
          {saved.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ol>
      )}
    </>
  );
}
