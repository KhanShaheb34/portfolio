'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { TWO_COLUMNS } from '@/components/transcript/columns';
import RichText from '@/components/transcript/RichText';
import { homeEntry, type Tab, watchHomeEntry } from '@/lib/arrival';
import type { AskReply } from '@/lib/ask/schema';
import type { Conversation as Data } from '@/lib/conversation';
import AskBox from './AskBox';
import AskedPair, { AskFallback } from './AskedPair';
import ConvoControls from './ConvoControls';
import ConvoNotes from './ConvoNotes';
import ConvoTranscript from './ConvoTranscript';
import { Journey, useJourney } from './Journey';
import { usePlayback } from './usePlayback';

type Asked = { id: string; question: string; answer: string };
type AskedNote = { id: string; text: string };

/** The fixed out-of-scope line names the address; link it wherever an answer does. */
const EMAIL = [{ phrase: 'hi@shakirul.com', href: 'mailto:hi@shakirul.com' }];

type ConversationProps = {
  data: Data;
  projectCount: number;
  askEnabled: boolean;
};

/** The home page: a transcript that plays and the notes it turns into. */
export default function Conversation(props: ConversationProps) {
  const { stage, arriving } = useJourney();
  return (
    <>
      <div aria-hidden="true" className="journey" ref={stage}>
        {arriving ? <Journey /> : null}
      </div>
      <ConversationBody {...props} arriving={arriving} />
    </>
  );
}

function ConversationBody({
  data,
  projectCount,
  askEnabled,
  arriving,
}: ConversationProps & { arriving: boolean }) {
  const {
    live,
    snap,
    status,
    moving,
    actLabel,
    onAct,
    listenLabel,
    onListen,
    listening,
    position,
    onSeek,
    continueInNotes,
    blockRefs,
    audioRef,
    onAudioError,
    onAudioPause,
    onAudioPlay,
  } = usePlayback(data, arriving);
  const [tab, selectTab] = useState<Tab>('transcript');
  const columns = useRef<HTMLDivElement>(null);
  const [asked, setAsked] = useState<Asked[]>([]);
  const [askedNotes, setAskedNotes] = useState<AskedNote[]>([]);
  const linesWaiting =
    snap.questions.includes('w') ||
    snap.sentences.some((block) => block.includes('w'));
  // What the tab promises is what is behind it: the notes landed so far.
  const noteCount = snap.notes.filter(Boolean).length + askedNotes.length;

  // An answered question joins the transcript; its facts join the notes.
  const onAsked = (question: string, reply: AskReply) => {
    const id = `${Date.now()}-${question}`;
    setAsked((before) => [...before, { id, question, answer: reply.answer }]);
    setAskedNotes((before) => [
      ...before,
      ...[...new Set(reply.notes)].map((text) => ({
        id: `${id}-${text}`,
        text,
      })),
    ]);
  };

  useLayoutEffect(
    () =>
      watchHomeEntry((entry) => {
        selectTab(entry.tab);
        // A same-page anchor may have targeted a hidden panel. Wait until the
        // tab change is committed, and preserve native scroll on history returns.
        const frame =
          !entry.playback && location.hash === '#notes'
            ? requestAnimationFrame(() =>
                document.getElementById('notes')?.scrollIntoView()
              )
            : undefined;
        return () => {
          if (frame !== undefined) {
            cancelAnimationFrame(frame);
          }
        };
      }),
    []
  );
  const setTab = (next: Tab) => {
    if (tab === next) {
      return;
    }
    homeEntry().tab = next;
    selectTab(next);
    // Keep the sticky switch in place when a reader changes panels deep
    // in the text. Navigation leaves scroll restoration to the browser.
    const panel = columns.current;
    if (
      panel &&
      window.matchMedia('(max-width: 760px)').matches &&
      panel.getBoundingClientRect().top < 0
    ) {
      panel.scrollIntoView({ block: 'start' });
    }
  };
  const openNotes = () => {
    setTab('notes');
    continueInNotes();
  };

  // On a phone only one column shows: Skip lands on the notes it promises,
  // and Replay goes back to the transcript that is about to play.
  const act = () => {
    setTab(snap.done ? 'transcript' : 'notes');
    onAct();
  };

  return (
    <div data-convo-live={live ? '' : undefined} data-convo-root>
      <ConvoControls
        actLabel={actLabel}
        data={data}
        linesWaiting={linesWaiting}
        listenLabel={listenLabel}
        onAct={act}
        onListen={() => {
          if (!listening || snap.done) {
            setTab('transcript');
          }
          onListen();
        }}
        onSeek={onSeek}
        percent={snap.percent}
        position={position}
        status={status}
      />

      {/* biome-ignore lint/a11y/useMediaCaption: the transcript on this page is the caption, and it follows the voice */}
      <audio
        onError={onAudioError}
        onPause={onAudioPause}
        onPlay={onAudioPlay}
        preload="none"
        ref={audioRef}
        src="/audio/conversation-mix.mp3"
      />

      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would add form semantics to two view buttons */}
      <div
        aria-label="Show the transcript or the notes"
        className="convo-tabs sticky top-2 z-[2] mt-6 gap-1.5 rounded-[14px] bg-panel p-1"
        role="group"
      >
        <TabButton
          label="Transcript"
          onSelect={() => setTab('transcript')}
          selected={tab === 'transcript'}
        />
        <TabButton
          label={`Notes · ${noteCount}`}
          onSelect={openNotes}
          selected={tab === 'notes'}
        />
      </div>

      <div
        className={`relative mt-10 phone:mt-8 scroll-mt-20 gap-y-14 ${TWO_COLUMNS}`}
        data-cols
        ref={columns}
      >
        <ConvoTranscript
          blockRefs={blockRefs}
          blocks={data.blocks}
          notes={data.notes}
          off={tab === 'notes'}
          questions={snap.questions}
          sentences={snap.sentences}
          shown={snap.notes}
          words={snap.words}
        >
          {askEnabled ? (
            <>
              <div aria-live="polite" className="contents">
                {asked.map((pair) => (
                  <AskedPair key={pair.id} question={pair.question}>
                    <p className="ask-in m-0 text-pretty phone:text-[1.1875rem] text-[1.3125rem] leading-[1.6]">
                      <RichText addresses links={EMAIL} text={pair.answer} />
                    </p>
                  </AskedPair>
                ))}
              </div>
              <AskBox
                asked={asked.map((one) => one.question)}
                onAsked={onAsked}
              />
              <AskFallback className="ask-fallback" />
            </>
          ) : (
            <AskFallback />
          )}
        </ConvoTranscript>
        <ConvoNotes
          notes={data.notes}
          off={tab === 'transcript'}
          paused={listening && !moving}
          projectCount={projectCount}
          shown={snap.notes}
        >
          {askedNotes.length > 0 ? (
            <div className="ph-no-capture wrap-anywhere flex flex-col gap-2">
              <h3 className="lab">You asked</h3>
              {askedNotes.map((note) => (
                <div className="note-in flex gap-2.5" key={note.id}>
                  <span aria-hidden="true" className="ck" />
                  <span className="min-w-0">
                    <span className="sr-only">Done: </span>
                    <RichText addresses text={note.text} />
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </ConvoNotes>
      </div>
    </div>
  );
}

function TabButton({
  label,
  selected,
  onSelect,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      aria-pressed={selected}
      className={`h-11 flex-1 cursor-pointer rounded-[10px] border-0 font-medium text-[0.9375rem] text-ink ${
        selected ? 'bg-tab' : 'bg-transparent'
      }`}
      onClick={onSelect}
      type="button"
    >
      {label}
    </button>
  );
}
