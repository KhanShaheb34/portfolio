'use client';

import { useLayoutEffect, useState } from 'react';
import { type Conversation as Data, snapshot } from '@/lib/conversation';
import ConvoControls from './ConvoControls';
import ConvoNotes from './ConvoNotes';
import ConvoTranscript from './ConvoTranscript';

type Tab = 'transcript' | 'notes';

type ConversationProps = {
  data: Data;
  projectCount: number;
  askEnabled: boolean;
};

const noop = () => {
  // Wired up with playback.
};

/** The home page: a transcript that plays and the notes it turns into. */
export default function Conversation({
  data,
  projectCount,
}: ConversationProps) {
  const [live, setLive] = useState(false);
  const [tab, setTab] = useState<Tab>('transcript');

  // Scripts are running: the phone tabs can take over from the stacked layout.
  useLayoutEffect(() => {
    setLive(true);
  }, []);

  const snap = snapshot(data, { mode: 'done' });
  const noteCount = snap.notes.filter(Boolean).length;

  return (
    <div data-convo-live={live ? '' : undefined} data-convo-root>
      <ConvoControls
        actLabel="Replay"
        listenLabel="Listen"
        moving={snap.active}
        onAct={noop}
        onListen={noop}
        percent={snap.percent}
        status="Noted"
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
          onSelect={() => setTab('notes')}
          selected={tab === 'notes'}
        />
      </div>

      <div className="mt-14 flex flex-wrap items-start justify-between gap-x-[88px] gap-y-14">
        <ConvoTranscript
          blockRef={() => null}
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
