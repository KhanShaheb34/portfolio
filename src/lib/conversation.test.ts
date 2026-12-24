import { expect, test } from 'bun:test';
import { readFile } from 'node:fs/promises';
import {
  clockText,
  conversation,
  questionAt,
  questionMarks,
  snapshot,
} from './conversation';

const BENGALI = /[ঀ-৿]/;
const COUNTS = /subscribers|visitors/;
const MIX_BITRATE = 128_000;
const idle = [null, null, null, null, null];

test('shape', () => {
  expect(conversation.blocks).toHaveLength(6);
  expect(conversation.blocks.flatMap((b) => b.sentences)).toHaveLength(22);
  expect(conversation.notes).toHaveLength(14);
});

test('silent: one second into the first block', () => {
  const s = snapshot(conversation, { mode: 'silent', elapsed: [1.0, ...idle] });
  expect(s.questions.at(0)).toBe('f');
  expect(s.sentences.at(0)).toEqual(['f', 's', 'w', 'w']);
  expect(s.sentences.at(1)?.every((x) => x === 'w')).toBe(true);
  expect(s.notes.at(0)).toBe(false);
  // One second of the 22 the six blocks take, not a count of lines shown.
  expect(s.percent).toBe(4.5);
  expect(s.active).toBe(true);
  expect(s.done).toBe(false);
});

test('silent: the first note lands at 3.5', () => {
  const s = snapshot(conversation, { mode: 'silent', elapsed: [3.5, ...idle] });
  expect(s.notes.at(0)).toBe(true);
});

test('silent: nothing started is not active and not done', () => {
  const s = snapshot(conversation, {
    mode: 'silent',
    elapsed: [null, ...idle],
  });
  expect(s.active).toBe(false);
  expect(s.done).toBe(false);
  expect(s.percent).toBe(0);
});

test('listen: follows the audio clock minus the lead-in', () => {
  const a = snapshot(conversation, {
    mode: 'listen',
    time: 3.3,
    playing: true,
  });
  expect(a.sentences.at(0)?.slice(0, 2)).toEqual(['f', 'w']);
  expect(a.percent).toBe(3);
  const b = snapshot(conversation, {
    mode: 'listen',
    time: 3.7,
    playing: true,
  });
  expect(b.sentences.at(0)?.at(1)).toBe('s');
});

test('listen: a note waits for the end of its sentence', () => {
  const before = snapshot(conversation, {
    mode: 'listen',
    time: 17.8,
    playing: true,
  });
  const after = snapshot(conversation, {
    mode: 'listen',
    time: 17.9,
    playing: true,
  });
  expect(before.notes.at(0)).toBe(false);
  expect(after.notes.at(0)).toBe(true);
});

test('listen: the last half second finishes everything', () => {
  const s = snapshot(conversation, {
    mode: 'listen',
    time: 109.5,
    playing: false,
  });
  expect(s.done).toBe(true);
  expect(s.notes.every(Boolean)).toBe(true);
});

test('done', () => {
  const s = snapshot(conversation, { mode: 'done' });
  expect(s.done).toBe(true);
  expect(s.percent).toBe(100);
  expect(s.active).toBe(false);
});

test('every highlight and link phrase occurs in its text, and no Bengali', () => {
  const missing: string[] = [];
  for (const block of conversation.blocks) {
    for (const sentence of block.sentences) {
      const phrases = [
        ...(sentence.highlight ? [sentence.highlight] : []),
        ...(sentence.links ?? []).map((l) => l.phrase),
      ];
      missing.push(...phrases.filter((p) => !sentence.text.includes(p)));
    }
  }
  for (const note of conversation.notes) {
    const phrases = (note.links ?? []).map((l) => l.phrase);
    missing.push(...phrases.filter((p) => !note.text.includes(p)));
  }
  expect(missing).toEqual([]);
  expect(BENGALI.test(JSON.stringify(conversation))).toBe(false);
});

test('every note points at a sentence that exists', () => {
  const bad = conversation.notes.filter(
    (n) =>
      !conversation.blocks.at(n.after.block)?.sentences.at(n.after.sentence)
  );
  expect(bad).toEqual([]);
});

test('where the voice asks each question', () => {
  const marks = questionMarks(conversation);
  expect(marks.map((m) => m.question)).toEqual(
    conversation.blocks.map((b) => b.question)
  );
  // The recording opens with 1.2 s of music before the first word.
  expect(marks.at(0)?.at).toBeCloseTo(1.2, 5);
  expect(marks.at(2)?.at).toBeCloseTo(43.51, 5);
  for (const mark of marks) {
    expect(mark.share).toBeCloseTo(mark.at / conversation.duration, 5);
    expect(mark.share).toBeGreaterThanOrEqual(0);
    expect(mark.share).toBeLessThan(1);
  }
});

test('the question being answered at a moment in the recording', () => {
  expect(questionAt(conversation, 0)).toBe('Who are you?');
  expect(questionAt(conversation, 45)).toBe('And outside of work?');
  expect(questionAt(conversation, 80)).toBe('What else have you made?');
  expect(questionAt(conversation, 109)).toBe('How do I reach you?');
});

test('seconds read as minutes and seconds', () => {
  expect(clockText(0)).toBe('0:00');
  expect(clockText(45.9)).toBe('0:45');
  expect(clockText(86.2)).toBe('1:26');
  expect(clockText(-3)).toBe('0:00');
});

test('silent: the playhead moves evenly with time, not line by line', () => {
  const at = (first: number) =>
    snapshot(conversation, { mode: 'silent', elapsed: [first, ...idle] })
      .percent;
  // Equal steps in time are equal steps along the ruler, lines or no lines.
  const steps = [0.5, 1, 1.5, 2, 2.5, 3].map((t) => at(t) - at(t - 0.5));
  for (const step of steps) {
    expect(step).toBeCloseTo(2.2, 0);
  }
});

test('silent: a finished block counts in full, a waiting one not at all', () => {
  const lengths = conversation.blocks.map((b) => b.silentDuration);
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const s = snapshot(conversation, {
    mode: 'silent',
    // The first block was scrolled past, the second is half way, the rest wait.
    elapsed: [
      Number.POSITIVE_INFINITY,
      (lengths.at(1) ?? 0) / 2,
      null,
      null,
      null,
      null,
    ],
  });
  const expected =
    (((lengths.at(0) ?? 0) + (lengths.at(1) ?? 0) / 2) / total) * 100;
  expect(s.percent).toBeCloseTo(expected, 0);
});

test('the home copy leaves out Thinking Lab, page views and "phone"', () => {
  const said = JSON.stringify([conversation.blocks, conversation.notes]);
  expect(said).not.toContain('Thinking Lab');
  expect(said).not.toContain('HealthERP');
  expect(said).not.toContain('page views');
  expect(said).not.toContain("someone's phone");
  expect(said).toContain("someone's screen");
});

test('the subscriber and visitor counts are not spoken, only noted', () => {
  const answers = conversation.blocks.flatMap((b) =>
    b.sentences.map((s) => s.text)
  );
  expect(answers.join(' ')).not.toMatch(COUNTS);
  expect(conversation.notes.map((n) => n.text).join(' ')).toContain(
    '3,800+ subscribers'
  );
  // The recording ends that answer where the page does.
  const next = conversation.blocks.at(3)?.voiceStart ?? 0;
  const last = conversation.blocks.at(2)?.sentences.at(-1)?.voice.at(1) ?? 0;
  expect(next - last).toBeLessThan(0.6);
});

test('the recording served is the one the transcript is timed to', async () => {
  const served = await readFile('public/audio/conversation-mix.mp3');
  const source = await readFile('design/audio/conversation-mix.mp3');
  expect(served.equals(source)).toBe(true);
  // mix.py writes a constant 128 kbit/s, so the size gives the length.
  const seconds = (served.length * 8) / MIX_BITRATE;
  expect(Math.abs(seconds - conversation.duration)).toBeLessThan(0.3);
});

test('the answers say more about Peaches, gg and trak.sh', () => {
  const answers = conversation.blocks.map((b) =>
    b.sentences.map((s) => s.text).join(' ')
  );
  expect(answers.at(1)).toContain('all three share one session');
  expect(answers.at(1)).toContain('internal beta');
  expect(answers.at(3)).toContain('worktrees');
  expect(answers.at(3)).toContain('which story got the clicks');
});

test('listen: a question arrives while the interviewer asks it', () => {
  const asked = (time: number) =>
    snapshot(conversation, { mode: 'listen', time, playing: true }).questions;
  // The interviewer starts the second question 17.05 s after the first word.
  expect(asked(17.5).at(1)).toBe('w');
  expect(asked(18.5).at(1)).toBe('s');
  expect(asked(21.4).at(1)).toBe('f');
  // Nobody asks the first one aloud: it is there from the first word.
  expect(asked(0.5).at(0)).toBe('w');
  expect(asked(1.3).at(0)).toBe('f');
});

test('every question but the first is asked aloud, before its answer', () => {
  const [first, ...rest] = conversation.blocks;
  expect(first?.ask).toBeUndefined();
  for (const block of rest) {
    const [start, end] = block.ask ?? [Number.NaN, Number.NaN];
    expect(start).toBe(block.voiceStart);
    expect(end).toBeLessThan(block.sentences.at(0)?.voice.at(0) ?? 0);
  }
});

test('every sentence has a time for each written word, in order', () => {
  for (const block of conversation.blocks) {
    for (const sentence of block.sentences) {
      const words = sentence.words ?? [];
      expect(words).toHaveLength(sentence.text.split(' ').length);
      const [from, to] = sentence.voice;
      let last = from - 0.2;
      for (const [start, end] of words) {
        expect(start).toBeGreaterThanOrEqual(last);
        expect(end).toBeGreaterThan(start);
        expect(end).toBeLessThanOrEqual(to + 0.01);
        last = start;
      }
    }
  }
});

test('listen: words arrive one at a time, just ahead of the voice', () => {
  const first = conversation.blocks.at(0)?.sentences.at(0);
  const [, , third] = first?.words ?? [];
  const [start, end] = third ?? [0, 0];
  const at = (t: number) =>
    snapshot(conversation, {
      mode: 'listen',
      time: conversation.voiceOffset + t,
      playing: true,
    });
  // "Shakirul", the third word of "Hi, I'm Shakirul Hasan Khan."
  expect(
    at(start - 0.3)
      .words?.at(0)
      ?.at(0)
      ?.at(2)
  ).toBe('w');
  expect(
    at(start - 0.1)
      .words?.at(0)
      ?.at(0)
      ?.at(2)
  ).toBe('s');
  expect(
    at(end - 0.01)
      .words?.at(0)
      ?.at(0)
      ?.at(2)
  ).toBe('s');
  expect(
    at(end + 0.01)
      .words?.at(0)
      ?.at(0)
      ?.at(2)
  ).toBe('f');
  // Words already said are clear, the ones to come are not there yet.
  expect(
    at(start + 0.05)
      .words?.at(0)
      ?.at(0)
  ).toEqual(['f', 'f', 's', 'w', 'w']);
});

test('listen: a sentence is final only once its last word is', () => {
  const sentence = conversation.blocks.at(0)?.sentences.at(2);
  const [, end] = sentence?.words?.at(-1) ?? [0, 0];
  const state = (t: number) =>
    snapshot(conversation, {
      mode: 'listen',
      time: conversation.voiceOffset + t,
      playing: true,
    })
      .sentences.at(0)
      ?.at(2);
  expect(state(end - 0.05)).toBe('s');
  expect(state(end + 0.05)).toBe('f');
});

test('words are only timed while listening', () => {
  expect(snapshot(conversation, { mode: 'done' }).words).toBeNull();
  expect(
    snapshot(conversation, { mode: 'silent', elapsed: [1, ...idle] }).words
  ).toBeNull();
});

test('listen: paused, the word being said is sharp', () => {
  const [start, end] = conversation.blocks
    .at(0)
    ?.sentences.at(0)
    ?.words?.at(2) ?? [0, 0];
  const time = conversation.voiceOffset + (start + end) / 2;
  const word = (playing: boolean) =>
    snapshot(conversation, { mode: 'listen', time, playing })
      .words?.at(0)
      ?.at(0)
      ?.at(2);
  expect(word(true)).toBe('s');
  expect(word(false)).toBe('f');
});

test('listen: paused, the question being asked is sharp', () => {
  const [start] = conversation.blocks.at(1)?.ask ?? [0, 0];
  const time = conversation.voiceOffset + start;
  const question = (playing: boolean) =>
    snapshot(conversation, { mode: 'listen', time, playing }).questions.at(1);
  expect(question(true)).toBe('s');
  expect(question(false)).toBe('f');
});

test('the time beside a question is a second of the recording inside it', () => {
  for (const block of conversation.blocks.slice(1)) {
    const [minutes, seconds] = block.time.split(':').map(Number);
    const shown = (minutes ?? 0) * 60 + (seconds ?? 0);
    const asked = conversation.voiceOffset + (block.ask?.at(0) ?? 0);
    expect(shown).toBeGreaterThanOrEqual(asked);
    expect(shown - asked).toBeLessThan(1);
    expect(questionAt(conversation, shown)).toBe(block.question);
  }
});

test('the Peaches note waits for the sentence that says internal beta', () => {
  const note = conversation.notes.find((n) => n.text.includes('Internal beta'));
  const sentence = conversation.blocks
    .at(note?.after.block ?? 0)
    ?.sentences.at(note?.after.sentence ?? 0);
  expect(sentence?.text).toBe("It's in internal beta right now.");
  expect(note?.silentAt).toBe(sentence?.silent.at(1));
});
