'use client';

import { useState } from 'react';
import type { Conversation as Data } from '@/lib/conversation';
import ConvoControls from './ConvoControls';
import ConvoNotes from './ConvoNotes';
import ConvoTranscript from './ConvoTranscript';
import { usePlayback } from './usePlayback';

type Tab = 'transcript' | 'notes';

type ConversationProps = {
  data: Data;
  projectCount: number;
  askEnabled: boolean;
};

/** The home page: a transcript that plays and the notes it turns into. */
export default function Conversation({
  data,
  projectCount,
}: ConversationProps) {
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
    finish,
    blockRefs,
    audioRef,
    onAudioError,
  } = usePlayback(data);
  const [tab, setTab] = useState<Tab>('transcript');
  const noteCount = snap.notes.filter(Boolean).length;

  // On a phone the notes tab has nothing to show mid-playback, so opening it
  // finishes the conversation.
  const openNotes = () => {
    setTab('notes');
    if (!(listening || snap.done)) {
      finish();
    }
  };

  return (
    <div data-convo-live={live ? '' : undefined} data-convo-root>
      <ConvoControls
        actLabel={actLabel}
        listenLabel={listenLabel}
        moving={moving}
        onAct={onAct}
        onListen={onListen}
        percent={snap.percent}
        status={status}
      />

      {/* biome-ignore lint/a11y/useMediaCaption: the transcript on this page is the caption, and it follows the voice */}
      <audio
        onError={onAudioError}
        preload="none"
        ref={audioRef}
        src="/audio/conversation-mix.mp3"
      />

      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would add form semantics to two view buttons */}
      <div
        aria-label="Show the transcript or the notes"
        className="convo-tabs sticky top-2 z-[2] mt-8 gap-1.5 rounded-[14px] bg-panel p-1"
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

      <div className="mt-14 flex flex-wrap items-start justify-between gap-x-[88px] gap-y-14">
        <ConvoTranscript
          blockRefs={blockRefs}
          blocks={data.blocks}
          off={tab === 'notes'}
          questions={snap.questions}
          sentences={snap.sentences}
        />
        <ConvoNotes
          notes={data.notes}
          off={tab === 'transcript'}
          projectCount={projectCount}
          shown={snap.notes}
        />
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
      className={`h-11 flex-1 cursor-pointer rounded-[10px] border-0 font-medium text-[15px] text-ink ${
        selected ? 'bg-tab' : 'bg-transparent'
      }`}
      onClick={onSelect}
      type="button"
    >
      {label}
    </button>
  );
}
