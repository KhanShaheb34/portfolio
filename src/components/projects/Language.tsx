import { useEffect, useRef, useState } from 'react';

const words: Record<string, string> = {
  ami: 'আমি',
  bangla: 'বাংলা',
  bhalo: 'ভালো',
  cha: 'চা',
  kemon: 'কেমন',
  achi: 'আছি',
};
// A deliberately small phonetic example, independent of the macOS IME.
// Prefer multi-letter sounds and use dependent vowels after consonants.
const sounds: Record<string, string> = {
  b: 'ব',
  bh: 'ভ',
  c: 'চ',
  ch: 'চ',
  chh: 'ছ',
  d: 'দ',
  dh: 'ধ',
  f: 'ফ',
  g: 'গ',
  gh: 'ঘ',
  h: 'হ',
  j: 'জ',
  jh: 'ঝ',
  k: 'ক',
  kh: 'খ',
  l: 'ল',
  m: 'ম',
  n: 'ন',
  ng: 'ং',
  p: 'প',
  ph: 'ফ',
  r: 'র',
  s: 'স',
  sh: 'শ',
  t: 'ত',
  th: 'থ',
  v: 'ভ',
  y: 'য়',
  z: 'জ',
};
const vowels: Record<string, [string, string]> = {
  a: ['আ', 'া'],
  i: ['ই', 'ি'],
  e: ['এ', 'ে'],
  o: ['ও', 'ো'],
  u: ['উ', 'ু'],
  oi: ['ঐ', 'ৈ'],
  ou: ['ঔ', 'ৌ'],
};
const tokens = /chh|[bcgdjkpst]h|ng|oi|ou|[a-z]/g;

function phonetic(word: string) {
  const key = word.toLowerCase();
  if (Object.hasOwn(words, key)) {
    return words[key];
  }
  return (key.match(tokens) ?? [])
    .map((token, i, parts) => {
      const vowel = vowels[token];
      if (vowel) {
        const previous = parts[i - 1];
        const dependent = Object.hasOwn(sounds, previous) && previous !== 'ng';
        return vowel[dependent ? 1 : 0];
      }
      return sounds[token] ?? token;
    })
    .join('');
}

export function Phonetic() {
  const [text, setText] = useState('ami bhalo achi');
  return (
    <>
      <p>
        Try a few Bengali sounds in Latin letters. This miniature keyboard
        covers the examples below and a small set of letters.
      </p>
      <label>
        Phonetic input
        <input
          autoComplete="off"
          maxLength={64}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          value={text}
        />
      </label>
      <output
        className="min-h-20 text-3xl leading-relaxed"
        data-paper
        lang="bn"
      >
        {text.replace(/[a-z]+/gi, phonetic)}
      </output>
      <div data-line>
        {Object.keys(words).map((word) => (
          <button key={word} onClick={() => setText(word)} type="button">
            {word}
          </button>
        ))}
      </div>
    </>
  );
}

const questions = [
  {
    word: 'succinct',
    choices: ['Brief and clear', 'Difficult to find', 'Slow to act'],
    answer: 0,
  },
  {
    word: 'tenacious',
    choices: ['Easily distracted', 'Persistent', 'Uncertain'],
    answer: 1,
  },
  {
    word: 'pragmatic',
    choices: ['Idealistic', 'Generous', 'Practical'],
    answer: 2,
  },
];
export function Quiz() {
  const [answers, setAnswers] = useState<number[]>([]);
  const [index, change] = useState(0);
  const question = questions[index];
  const answered = answers[index] !== undefined;
  // Answering disables the choices and "Next word" replaces itself, so the
  // focused button disappears each time. Hand focus to what comes next, but
  // only once the visitor has used the quiz.
  const used = useRef(false);
  const first = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const score = useRef<HTMLOutputElement>(null);
  useEffect(() => {
    if (!used.current) {
      return;
    }
    if (index >= questions.length) {
      score.current?.focus();
    } else {
      (answered ? next : first).current?.focus();
    }
  }, [answered, index]);
  // A page kept alive in the background runs its effects again when it comes
  // back. That return is not a use of the quiz, so it must not move focus.
  useEffect(
    () => () => {
      used.current = false;
    },
    []
  );
  if (!question) {
    const missed = questions.filter((q, i) => answers[i] !== q.answer);
    return (
      <>
        <output ref={score} tabIndex={-1}>
          {answers.length - missed.length} of {answers.length} correct
        </output>
        {missed.length ? (
          <div data-paper>
            <div className="lab mb-2">Review</div>
            {missed.map((q) => (
              <p key={q.word}>
                <strong>{q.word}</strong> · {q.choices[q.answer]}
              </p>
            ))}
          </div>
        ) : (
          <p>All three correct. Your review list is empty.</p>
        )}
      </>
    );
  }
  return (
    <>
      <p>Choose the closest meaning. Missed words go on your review list.</p>
      <div className="grid gap-2" data-paper>
        <span className="lab">
          {index + 1} of {questions.length}
        </span>
        <strong className="mb-2 text-2xl">{question.word}</strong>
        {question.choices.map((choice, i) => (
          <button
            aria-pressed={answers[index] === i}
            disabled={answered}
            key={choice}
            onClick={() => {
              used.current = true;
              setAnswers([...answers, i]);
            }}
            ref={i === 0 ? first : undefined}
            type="button"
          >
            {choice}
          </button>
        ))}
      </div>
      {answered && (
        <>
          <output>
            {answers[index] === question.answer
              ? 'Correct.'
              : `Added to review. The answer is “${question.choices[question.answer]}”.`}
          </output>
          <div data-line>
            <button
              data-primary
              onClick={() => {
                // Pressed after a return to the page, this is a use again.
                used.current = true;
                change(index + 1);
              }}
              ref={next}
              type="button"
            >
              {index === questions.length - 1 ? 'See results' : 'Next word'}
            </button>
          </div>
        </>
      )}
    </>
  );
}

const clips = [
  {
    name: 'Studio',
    reference: 'we crossed the river at sunrise',
    a: 'we crossed the river at sunrise',
    b: 'we cross the river at sunset',
  },
  {
    name: 'Busy street',
    reference: 'meet me near the station',
    a: 'meet me at a stadium',
    b: 'meet me near the stadium',
  },
];
export function Speech() {
  const [clip, setClip] = useState(clips[0]);
  const expected = clip.reference.split(' ');
  return (
    <>
      <p>
        Compare two sample transcripts against the reference. Choose a setting
        to see which model missed fewer words.
      </p>
      <div data-line>
        {clips.map((c) => (
          <button
            aria-pressed={clip === c}
            key={c.name}
            onClick={() => setClip(c)}
            type="button"
          >
            {c.name}
          </button>
        ))}
      </div>
      <p>Reference · {clip.reference}</p>
      <div className="grid gap-5" data-paper>
        {[clip.a, clip.b].map((line, index) => {
          const transcript = line.split(' ');
          const errors = transcript.filter(
            (word, i) => word !== expected[i]
          ).length;
          return (
            <div key={line}>
              <div className="lab mb-2">
                Model {index === 0 ? 'A' : 'B'} · {errors} / {transcript.length}{' '}
                words wrong
              </div>
              {transcript.map((word, i) => (
                <span key={i}>
                  {i ? ' ' : ''}
                  {word === expected[i] ? (
                    word
                  ) : (
                    <mark className="bg-hl text-ink underline decoration-dotted">
                      {word}
                    </mark>
                  )}
                </span>
              ))}
            </div>
          );
        })}
      </div>
    </>
  );
}
