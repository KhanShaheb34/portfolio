'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import { questionEvent } from '@/lib/ask/event';
import {
  type AskReply,
  MAX_QUESTION,
  parseReply,
  unasked,
} from '@/lib/ask/schema';
import AskedPair from './AskedPair';

const TIMEOUT_MS = 20_000;

const CHIP =
  'h-11 cursor-pointer rounded-[22px] border border-line bg-transparent px-4 text-[0.9375rem] text-ink hover:border-ink disabled:cursor-default disabled:opacity-50';

const TOO_MANY = 429;

/** The reply; 'limit' when the visitor is over one; null for anything else: no network, an error, a timeout. */
async function send(
  question: string,
  signal: AbortSignal
): Promise<AskReply | 'limit' | null> {
  try {
    const response = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question }),
      signal,
    });
    if (response.status === TOO_MANY) {
      return 'limit';
    }
    if (!response.ok) {
      return null;
    }
    return parseReply(await response.json());
  } catch {
    return null;
  }
}

type AskBoxProps = {
  /** The questions answered so far; a suggestion is offered only until it is one of them. */
  asked: string[];
  /** Called once per answered question. */
  onAsked: (question: string, reply: AskReply) => void;
};

/** "Your turn": a question box, the suggestions not yet asked, and the waiting and failed states. */
export default function AskBox({ asked, onAsked }: AskBoxProps) {
  const [text, setText] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [failed, setFailed] = useState<'no' | 'unsent' | 'limit'>('no');
  // A ref as well as state: two clicks can land before the first re-render.
  const busy = useRef(false);
  const field = useRef<HTMLInputElement>(null);
  const chips = useRef<HTMLDivElement>(null);
  // Where the question came from: the field, or a suggestion's place in the row.
  const origin = useRef<'field' | number>('field');
  // Set when the wait ends, if focus should go back to where it came from.
  const refocus = useRef<'field' | number | null>(null);

  // The field and the suggestions are locked while waiting, which drops focus
  // on the floor. Hand it back when the wait ends: to the field, or to the
  // suggestion now standing where the asked one stood.
  useEffect(() => {
    const back = refocus.current;
    if (pending !== null || back === null) {
      return;
    }
    refocus.current = null;
    const left = [...(chips.current?.querySelectorAll('button') ?? [])];
    const target =
      back === 'field' ? field.current : (left.at(back) ?? left.at(-1));
    (target ?? field.current)?.focus({ preventScroll: true });
  }, [pending]);

  const ask = async (raw: string) => {
    const question = raw.trim().slice(0, MAX_QUESTION);
    if (question.length === 0 || busy.current) {
      return;
    }
    busy.current = true;
    // The box empties and locks until this one is answered.
    setText('');
    setFailed('no');
    setPending(question);

    // Not cancelled when the visitor leaves the page: Next may keep it alive,
    // and the answer should be there when they come back. The timeout is what
    // guarantees the box never stays on "Thinking".
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    const reply = await send(question, controller.signal);
    clearTimeout(timer);
    busy.current = false;

    // Focus still in the box, or nowhere: it is ours to put back. A visitor
    // who moved to something else on the page is left there.
    const at = document.activeElement;
    if (!at || at === document.body || at.closest('.askpad')) {
      refocus.current = origin.current;
    }
    setPending(null);
    if (reply === null || reply === 'limit') {
      // Back in the box, so a failure loses nothing.
      setText(question);
      setFailed(reply === null ? 'unsent' : 'limit');
      return;
    }
    const event = questionEvent(
      question,
      reply,
      origin.current === 'field' ? 'typed' : 'chip'
    );
    track(event.name, event.properties);
    onAsked(question, reply);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    origin.current = 'field';
    ask(text).catch(() => setFailed('unsent'));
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
            className="ph-no-capture h-12 min-w-0 flex-[1_1_240px] rounded-xl border border-line bg-field px-4 text-[1.0625rem] text-ink placeholder:text-muted disabled:opacity-50"
            disabled={waiting}
            id="ask-q"
            maxLength={MAX_QUESTION}
            onChange={(event) => setText(event.target.value)}
            placeholder="What do you want to know?"
            ref={field}
            type="text"
            value={text}
          />
          <button
            className="h-12 cursor-pointer rounded-xl border border-ink bg-ink px-[22px] font-medium text-[0.9375rem] text-bg disabled:cursor-default disabled:opacity-50"
            disabled={waiting}
            type="submit"
          >
            Ask
          </button>
        </div>
        {failed === 'unsent' ? (
          <p className="m-0 text-[0.9375rem] leading-normal" role="alert">
            <strong className="font-semibold">Not sent.</strong> I couldn't
            reach the agent just now. Your question is still in the box. Try
            again, or write to{' '}
            <a href="mailto:hi@shakirul.com">hi@shakirul.com</a>.
          </p>
        ) : null}
        {failed === 'limit' ? (
          <p className="m-0 text-[0.9375rem] leading-normal" role="alert">
            <strong className="font-semibold">Not sent.</strong> That's the
            limit on questions for now. Yours is still in the box. Try again in
            a little while, or write to{' '}
            <a href="mailto:hi@shakirul.com">hi@shakirul.com</a>.
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2" ref={chips}>
          {unasked(asked).map((suggestion) => (
            <button
              className={CHIP}
              disabled={waiting}
              key={suggestion}
              onClick={(event) => {
                const row = [
                  ...(chips.current?.querySelectorAll('button') ?? []),
                ];
                origin.current = row.indexOf(event.currentTarget);
                ask(suggestion).catch(() => setFailed('unsent'));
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
