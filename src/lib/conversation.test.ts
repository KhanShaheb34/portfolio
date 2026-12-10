import { expect, test } from 'bun:test';
import {
  clockText,
  conversation,
  questionAt,
  questionMarks,
  snapshot,
} from './conversation';

const BENGALI = /[ঀ-৿]/;
const idle = [null, null, null, null, null];

test('shape', () => {
  expect(conversation.blocks).toHaveLength(6);
  expect(conversation.blocks.flatMap((b) => b.sentences)).toHaveLength(21);
  expect(conversation.notes).toHaveLength(16);
});

test('silent: one second into the first block', () => {
  const s = snapshot(conversation, { mode: 'silent', elapsed: [1.0, ...idle] });
  expect(s.questions.at(0)).toBe('f');
  expect(s.sentences.at(0)).toEqual(['f', 's', 'w', 'w']);
  expect(s.sentences.at(1)?.every((x) => x === 'w')).toBe(true);
  expect(s.notes.at(0)).toBe(false);
  // One second of the 21.3 the six blocks take, not a count of lines shown.
  expect(s.percent).toBe(4.7);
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
    time: 3.0,
    playing: true,
  });
  expect(a.sentences.at(0)?.slice(0, 2)).toEqual(['f', 'w']);
  expect(a.percent).toBe(3.5);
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
    time: 17.9,
    playing: true,
  });
  const after = snapshot(conversation, {
    mode: 'listen',
    time: 18.0,
    playing: true,
  });
  expect(before.notes.at(0)).toBe(false);
  expect(after.notes.at(0)).toBe(true);
});

test('listen: the last half second finishes everything', () => {
  const s = snapshot(conversation, {
    mode: 'listen',
    time: 86.0,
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

test('one marker for each question, where the voice asks it', () => {
  const marks = questionMarks(conversation);
  expect(marks.map((m) => m.question)).toEqual(
    conversation.blocks.map((b) => b.question)
  );
  // The recording opens with 1.2 s of music before the first question.
  expect(marks.at(0)?.at).toBeCloseTo(1.2, 5);
  expect(marks.at(2)?.at).toBeCloseTo(38.2, 5);
  for (const mark of marks) {
    expect(mark.share).toBeCloseTo(mark.at / conversation.duration, 5);
    expect(mark.share).toBeGreaterThanOrEqual(0);
    expect(mark.share).toBeLessThan(1);
  }
});

test('the question being answered at a moment in the recording', () => {
  expect(questionAt(conversation, 0)).toBe('Who are you?');
  expect(questionAt(conversation, 45)).toBe('And outside of work?');
  expect(questionAt(conversation, 86)).toBe('How do I reach you?');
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
    expect(step).toBeCloseTo(2.35, 0);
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
