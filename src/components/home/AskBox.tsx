'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  type AskReply,
  MAX_QUESTION,
  parseReply,
  SUGGESTIONS,
} from '@/lib/ask/schema';
import AskedPair from './AskedPair';

const TIMEOUT_MS = 20_000;

const CHIP =
  'h-11 cursor-pointer rounded-[22px] border border-line bg-transparent px-4 text-[15px] text-ink hover:border-ink disabled:cursor-default disabled:opacity-50';

/** The reply, or null for anything that is not one: no network, an error status, a timeout. */
async function send(
  question: string,
  signal: AbortSignal
): Promise<AskReply | null> {
  try {
    const response = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question }),
      signal,
    });
    if (!response.ok) {
      return null;
    }
    return parseReply(await response.json());
  } catch {
    return null;
  }
}

type AskBoxProps = {
  /** Called once per answered question. */
  onAsked: (question: string, reply: AskReply) => void;
};

/** "Your turn": a question box, four suggestions, and the waiting and failed states. */
export default function AskBox({ onAsked }: AskBoxProps) {
  const [text, setText] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  // A ref as well as state: two clicks can land before the first re-render.
  const busy = useRef(false);
  const inFlight = useRef<AbortController | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      inFlight.current?.abort();
    };
  }, []);

  const ask = async (raw: string) => {
    const question = raw.trim().slice(0, MAX_QUESTION);
    if (question.length === 0 || busy.current) {
      return;
    }
    busy.current = true;
    // The question stays in the box until it is answered, so a failure loses nothing.
    setText(question);
    setFailed(false);
    setPending(question);

    const controller = new AbortController();
    inFlight.current = controller;
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    const reply = await send(question, controller.signal);
    clearTimeout(timer);
    busy.current = false;
    if (!alive.current) {
      return;
    }

    setPending(null);
    if (reply) {
      setText((now) => (now === question ? '' : now));
      onAsked(question, reply);
    } else {
      setFailed(true);
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    ask(text).catch(() => setFailed(true));
  };

  const waiting = pending !== null;

  return (
    <>
      {pending ? (
        <AskedPair question={pending}>
          <output className="lab block">Thinking</output>
        </AskedPair>
      ) : null}

      <form
        className="askpad flex flex-col gap-3 phone:pl-0 pl-[68px]"
        onSubmit={submit}
      >
        <label className="lab" htmlFor="ask-q">
          Your turn. Ask something.
        </label>
        <div className="flex flex-wrap gap-2.5">
          <input
            autoComplete="off"
            className="h-12 min-w-0 flex-[1_1_240px] rounded-xl border border-line bg-field px-4 text-[17px] text-ink placeholder:text-muted"
            id="ask-q"
            maxLength={MAX_QUESTION}
            onChange={(event) => setText(event.target.value)}
            placeholder="What do you want to know?"
            type="text"
            value={text}
          />
          <button
            className="h-12 cursor-pointer rounded-xl border border-ink bg-ink px-[22px] font-medium text-[15px] text-bg disabled:cursor-default disabled:opacity-50"
            disabled={waiting}
            type="submit"
          >
            Ask
          </button>
        </div>
        {failed ? (
          <p className="m-0 text-[15px] leading-normal" role="alert">
            <strong className="font-semibold">Not sent.</strong> I couldn't
            reach the agent just now. Your question is still in the box. Try
            again, or write to{' '}
            <a href="mailto:hi@shakirul.com">hi@shakirul.com</a>.
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((suggestion) => (
            <button
              className={CHIP}
              disabled={waiting}
              key={suggestion}
              onClick={() => {
                ask(suggestion).catch(() => setFailed(true));
              }}
              type="button"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </form>
    </>
  );
}
