import conversationData from '@/data/conversation.json' with { type: 'json' };

type Range = [start: number, end: number];

type PhraseLink = { phrase: string; href: string };

type Sentence = {
  text: string;
  highlight?: string;
  links?: PhraseLink[];
  silent: Range;
  voice: Range;
  /** When each word of `text` (split on spaces) is spoken. */
  words?: Range[];
};

export type Block = {
  time: string;
  question: string;
  voiceStart: number;
  /** When the interviewer asks it aloud. The first question is not spoken. */
  ask?: Range;
  silentDuration: number;
  sentences: Sentence[];
};

export type NoteGroupName =
  | 'Who'
  | 'In progress'
  | 'Writing'
  | 'Made'
  | 'Worked at'
  | 'Reach';

export type Note = {
  group: NoteGroupName;
  kind: 'text' | 'open' | 'done' | 'link';
  text: string;
  href?: string;
  links?: PhraseLink[];
  /** 0-based sentence index inside the block; the question is not counted. */
  after: { block: number; sentence: number };
  silentAt: number;
};

export type Conversation = {
  voiceOffset: number;
  duration: number;
  rate: number;
  blocks: Block[];
  notes: Note[];
};

/** waiting, speaking, final */
export type SegState = 'w' | 's' | 'f';

export type Clock =
  | { mode: 'done' }
  /** Per block: seconds since it started, times the rate. null = not started. */
  | { mode: 'silent'; elapsed: (number | null)[] }
  /** Audio seconds. */
  | { mode: 'listen'; time: number; playing: boolean };

export type Snapshot = {
  questions: SegState[];
  sentences: SegState[][];
  /** Per block, sentence and word, while listening; null when lines arrive whole. */
  words: SegState[][][] | null;
  notes: boolean[];
  percent: number;
  done: boolean;
  active: boolean;
};

export const conversation = conversationData as Conversation;

/** The status while the timer stands in for a voice that would not load. */
export const WITHOUT_SOUND = 'Playing without sound';

const SPEAK_LEAD = 0.1;
/** A word shows, blurred, this long before it is said. */
const WORD_LEAD = 0.15;
const SPEAK_MAX = 0.9;
const SPEAK_SHARE = 0.5;
const ALMOST_OVER = 0.995;
const TENTHS = 10;
const FULL = 100;

const oneDecimal = (value: number) => Math.round(value * TENTHS) / TENTHS;

function countFinals(questions: SegState[], sentences: SegState[][]) {
  const all = [...questions, ...sentences.flat()];
  return { finals: all.filter((s) => s === 'f').length, total: all.length };
}

function doneSnapshot(c: Conversation): Snapshot {
  return {
    questions: c.blocks.map(() => 'f'),
    sentences: c.blocks.map((b) => b.sentences.map(() => 'f')),
    words: null,
    notes: c.notes.map(() => true),
    percent: FULL,
    done: true,
    active: false,
  };
}

function silentState(sentence: Sentence, elapsed: number | null): SegState {
  if (elapsed === null || elapsed < sentence.silent[0]) {
    return 'w';
  }
  return elapsed < sentence.silent[1] ? 's' : 'f';
}

/**
 * How far through the silent playback, 0 to 1, by time: the seconds played
 * out of the seconds all the blocks take. Counting lines shown instead made
 * the playhead stand still and then jump. A block that was skipped counts in
 * full, one that has not started counts for nothing.
 */
function silentShare(c: Conversation, elapsed: (number | null)[]): number {
  let played = 0;
  let total = 0;
  for (const [b, block] of c.blocks.entries()) {
    const t = elapsed.at(b) ?? null;
    total += block.silentDuration;
    played += t === null ? 0 : Math.max(0, Math.min(block.silentDuration, t));
  }
  return total > 0 ? played / total : 1;
}

function silentSnapshot(c: Conversation, elapsed: (number | null)[]): Snapshot {
  const at = (block: number) => elapsed.at(block) ?? null;
  const questions = c.blocks.map(
    (_, b): SegState => (at(b) === null ? 'w' : 'f')
  );
  const sentences = c.blocks.map((block, b) =>
    block.sentences.map((sentence) => silentState(sentence, at(b)))
  );
  const notes = c.notes.map((note) => {
    const t = at(note.after.block);
    return t !== null && t >= note.silentAt;
  });
  const { finals, total } = countFinals(questions, sentences);
  const active = c.blocks.some((block, b) => {
    const t = at(b);
    return t !== null && t >= 0 && t < block.silentDuration;
  });
  return {
    questions,
    sentences,
    words: null,
    notes,
    percent: oneDecimal(silentShare(c, elapsed) * FULL),
    done: finals === total,
    active,
  };
}

function spokenState([start, end]: Range, t: number): SegState {
  if (t < start - SPEAK_LEAD) {
    return 'w';
  }
  const settle = start + Math.min(SPEAK_MAX, (end - start) * SPEAK_SHARE);
  return t < settle ? 's' : 'f';
}

/** Paused, the word being said is shown sharp: a blur that never clears reads as broken. */
function wordState([start, end]: Range, t: number, playing: boolean): SegState {
  if (t < start - WORD_LEAD) {
    return 'w';
  }
  return playing && t < end ? 's' : 'f';
}

/** A sentence with word times is there from its first word to its last. */
function sentenceState(sentence: Sentence, t: number): SegState {
  const first = sentence.words?.at(0);
  const last = sentence.words?.at(-1);
  if (!(first && last)) {
    return spokenState(sentence.voice, t);
  }
  if (t < first[0] - WORD_LEAD) {
    return 'w';
  }
  return t < last[1] ? 's' : 'f';
}

/**
 * A question arrives as the interviewer asks it; an unspoken one is just there.
 * Paused, a question that has started is shown sharp, as a word is.
 */
function askedState(block: Block, t: number, playing: boolean): SegState {
  if (!block.ask) {
    return t >= block.voiceStart ? 'f' : 'w';
  }
  const state = spokenState(block.ask, t);
  return state === 's' && !playing ? 'f' : state;
}

function listenSnapshot(
  c: Conversation,
  time: number,
  playing: boolean
): Snapshot {
  const frac = Math.max(0, Math.min(1, time / c.duration));
  const percent = oneDecimal(frac * FULL);
  if (frac >= ALMOST_OVER) {
    return { ...doneSnapshot(c), percent, active: playing };
  }
  const t = time - c.voiceOffset;
  const questions = c.blocks.map((block) => askedState(block, t, playing));
  const sentences = c.blocks.map((block) =>
    block.sentences.map((sentence) => sentenceState(sentence, t))
  );
  const words = c.blocks.map((block) =>
    block.sentences.map((sentence) =>
      (sentence.words ?? []).map((word) => wordState(word, t, playing))
    )
  );
  const notes = c.notes.map((note) => {
    const sentence = c.blocks
      .at(note.after.block)
      ?.sentences.at(note.after.sentence);
    return sentence ? t >= sentence.voice[1] : true;
  });
  const { finals, total } = countFinals(questions, sentences);
  return {
    questions,
    sentences,
    words,
    notes,
    percent,
    done: finals === total,
    active: playing,
  };
}

/** What the page shows at one moment: each line's state and which notes exist. */
export function snapshot(c: Conversation, clock: Clock): Snapshot {
  switch (clock.mode) {
    case 'silent':
      return silentSnapshot(c, clock.elapsed);
    case 'listen':
      return listenSnapshot(c, clock.time, clock.playing);
    default:
      return doneSnapshot(c);
  }
}

/** A question's place in the recording: the second it is asked, and that as a share of the whole. */
export type Mark = { question: string; at: number; share: number };

/** Where the voice asks each question: used to name the question a place on the ruler falls in. */
export function questionMarks(c: Conversation): Mark[] {
  return c.blocks.map((block) => {
    const at = c.voiceOffset + block.voiceStart;
    return { question: block.question, at, share: at / c.duration };
  });
}

/** The question being answered at this second of the recording. */
export function questionAt(c: Conversation, time: number): string {
  const asked = questionMarks(c).filter((mark) => mark.at <= time);
  return (asked.at(-1) ?? questionMarks(c).at(0))?.question ?? '';
}

const MINUTE = 60;

/** Seconds as minutes and seconds: 86.2 reads "1:26". */
export function clockText(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const rest = String(whole % MINUTE).padStart(2, '0');
  return `${Math.floor(whole / MINUTE)}:${rest}`;
}
