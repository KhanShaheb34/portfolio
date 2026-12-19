'use client';

import { type ComponentType, useState } from 'react';
import type { ProjectSlug } from '@/lib/projects';
import styles from './Demo.module.css';
import { Phonetic, Quiz, Speech } from './Language';
import { Cache, Graph, Meeting } from './Systems';
import { Analytics, Typing, Usage } from './Tools';
import { Command, Outreach, Resume } from './Workflows';

const demos: Record<ProjectSlug, [string, ComponentType]> = {
  'montu-mia': ['Can you save Montu a server trip?', Cache],
  ramble: ['One meeting, three devices', Meeting],
  gg: ['Follow a branch', Graph],
  trak: ['Which story got the clicks?', Analytics],
  claudebar: ['Where did the tokens go?', Usage],
  'type-win': ['Five seconds on the clock', Typing],
  'avro-silicon': ['Type by sound', Phonetic],
  vocables: ['A three-word quiz', Quiz],
  bochon: ['Compare two transcripts', Speech],
  profreach: ['Who needs a follow-up?', Outreach],
  coterm: ['Build a command', Command],
  resume: ['Write a stronger bullet', Resume],
};

export default function Demo({ slug }: { slug: string }) {
  const [version, reset] = useState(0);
  if (!Object.hasOwn(demos, slug)) {
    return null;
  }
  const [name, Example] = demos[slug as keyof typeof demos];
  return (
    <section aria-label="Interactive demo" className={styles.demo} id="demo">
      <div className="-mt-2 mb-2 flex items-center justify-between">
        <span className="lab">Try it · Sample data</span>
        <button data-reset onClick={() => reset((v) => v + 1)} type="button">
          Reset
        </button>
      </div>
      <h2>{name}</h2>
      <div className="flex flex-col gap-4" key={version}>
        <Example />
      </div>
    </section>
  );
}
