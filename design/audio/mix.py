"""Builds the home page recording from the two voice takes and the music.

Run from the repository root:  python3 design/audio/mix.py

Each voice was generated as one take with long pauses between its turns
(ElevenLabs v4: "Archel" for Shakirul, "Jenna" for the interviewer). This cuts
the takes at those pauses, lays the turns out as a conversation over the music,
and writes the times into src/data/conversation.json, in seconds from the
first word: when each question is asked, and when each sentence and each of
its words is spoken. The word times come from a transcription of Shakirul's
take (words-shakirul.json).
"""

import json
import math
import os
import re
import shutil
import subprocess
import tempfile

HERE = "design/audio"
ME = f"{HERE}/voice-shakirul.mp3"
HOST = f"{HERE}/voice-interviewer.mp3"
MUSIC = f"{HERE}/music-only.mp3"
WORDS = f"{HERE}/words-shakirul.json"
PAGE = "src/data/conversation.json"
SERVED = "public/audio/conversation-mix.mp3"

LEAD_IN = 1.2  # music alone before the first word
TAIL = 2.6  # music alone after the last word, fading out
AFTER_ANSWER = 0.35  # silence before the interviewer speaks
AFTER_QUESTION = 0.3  # silence before the answer
ME_GAIN = 4.9  # dB, both voices brought to about -18.5 LUFS
HOST_GAIN = 6.2
MUSIC_GAIN = -28.0
MUSIC_LENGTH = 90.0
LOOP_FADE = 4.0

# Where each turn sits in its take, and the sentences inside it.
ME_TURNS = [
    (0.00, 16.70, [(0.02, 2.03), (2.44, 4.46), (4.87, 11.18), (11.62, 16.66)]),
    (18.68, 40.24, [(18.70, 20.41), (20.84, 28.65), (29.00, 34.38), (34.75, 38.29), (38.64, 40.20)]),
    # The take goes on to 54.36 with subscriber and visitor counts that went out of date: left out.
    (42.06, 50.10, [(42.70, 43.60), (44.01, 50.03)]),
    (56.02, 80.93, [(56.04, 59.45), (59.81, 66.14), (66.54, 69.73), (70.12, 75.44), (75.82, 80.89)]),
    (82.51, 91.42, [(82.53, 84.34), (84.75, 89.90), (90.32, 91.38)]),
    (93.12, 100.48, [(93.14, 95.08), (95.49, 97.50), (97.91, 100.45)]),
]
# The interviewer's five questions, in order.
# The fourth starts after her remark about the subscriber count, which is left out.
HOST_TURNS = [(0.00, 3.05), (6.21, 9.70), (14.34, 15.53), (16.49, 20.62), (21.62, 24.88)]
# "Mm-hm", laid over the pause after "notes and checklists" in the second answer.
MM_HM = (4.11, 4.84)
MM_HM_AT = (1, 28.60)  # answer index, and the second of Shakirul's take it lands on


# Written words the voice says as several, and sounds the page leaves out.
SPOKEN_AS = {
    "gg": 2,  # "G G"
    "trak.sh": 4,  # "track dot S H"
    "type.win,": 3,
    "Bengali.AI.": 4,
    "hi@shakirul.com.": 5,
}
UNWRITTEN = {"um,", "Yeah,"}


def plain(word):
    return re.sub(r"[^a-z0-9]", "", word.lower())


def word_times(texts):
    """For each sentence of each answer, the seconds of the take each written word covers."""
    heard = [
        w
        for w in json.load(open(WORDS))["words"]
        if "[" not in w["text"] and "]" not in w["text"] and w["text"] not in UNWRITTEN
    ]
    out = []
    if len(texts) != len(ME_TURNS):
        raise SystemExit(f"{len(texts)} answers written, {len(ME_TURNS)} recorded")
    for (_, _, sentences), written in zip(ME_TURNS, texts):
        turn = []
        if len(written) != len(sentences):
            raise SystemExit(f"{len(written)} sentences written, {len(sentences)} recorded: {written[0]!r}")
        for n, ((a, b), text) in enumerate(zip(sentences, written)):
            said = [w for w in heard if a - 0.1 <= w["start"] < b]
            times = []
            for token in text.split(" "):
                count = SPOKEN_AS.get(token, 1)
                if len(said) < count:
                    raise SystemExit(f"the take runs out of words at {token!r} in {text!r}")
                group = [said.pop(0) for _ in range(count)]
                # Same count is not enough: the word heard must be the word written.
                if count == 1 and plain(group[0]["text"]) != plain(token):
                    raise SystemExit(f"written {token!r}, heard {group[0]['text']!r} in {text!r}")
                times.append([max(a, group[0]["start"]), group[-1]["end"]])
            if said:
                raise SystemExit(f"words left over in {text!r}: {said}")
            # A word ends where the next begins, and the last where the sentence does.
            for i, pair in enumerate(times):
                pair[1] = min(pair[1], times[i + 1][0] if i + 1 < len(times) else b, b)
            turn.append(times)
        out.append(turn)
    return out


def layout(texts):
    """Where every clip starts, in seconds from the first word."""
    clips = []  # (source, start in source, end in source, start in the recording)
    blocks = []
    cursor = 0.0
    timed = word_times(texts)
    for index, (start, end, sentences) in enumerate(ME_TURNS):
        ask = None
        if index > 0:
            q_start, q_end = HOST_TURNS[index - 1]
            cursor += AFTER_ANSWER
            ask = (cursor, cursor + q_end - q_start)
            clips.append((HOST, q_start, q_end, cursor))
            cursor = ask[1] + AFTER_QUESTION
        clips.append((ME, start, end, cursor))
        if MM_HM_AT[0] == index:
            clips.append((HOST, *MM_HM, cursor + MM_HM_AT[1] - start))
        blocks.append(
            {
                "voiceStart": round(ask[0] if ask else 0.0, 2),
                "ask": [round(ask[0], 2), round(ask[1], 2)] if ask else None,
                "voice": [
                    [round(cursor + a - start, 2), round(cursor + b - start, 2)]
                    for a, b in sentences
                ],
                "words": [
                    [[round(cursor + a - start, 2), round(cursor + b - start, 2)] for a, b in words]
                    for words in timed[index]
                ],
            }
        )
        cursor += end - start
    return clips, blocks, cursor


def build(clips, spoken, out):
    total = LEAD_IN + spoken + TAIL
    inputs = ["-i", ME, "-i", HOST, "-i", MUSIC, "-i", MUSIC]
    parts = []
    labels = []
    for n, (source, start, end, at) in enumerate(clips):
        stream = 0 if source == ME else 1
        gain = ME_GAIN if source == ME else HOST_GAIN
        length = end - start
        delay = int(round((LEAD_IN + at) * 1000))
        parts.append(
            f"[{stream}:a]atrim={start}:{end},asetpts=PTS-STARTPTS,"
            f"afade=t=in:d=0.02,afade=t=out:st={length - 0.03:.3f}:d=0.03,"
            f"volume={gain}dB,aresample=48000,aformat=channel_layouts=stereo,"
            f"adelay={delay}:all=1[c{n}]"
        )
        labels.append(f"[c{n}]")
    parts.append(
        f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0:duration=longest[voice]"
    )
    # The music is shorter than the conversation: play it twice with a crossfade.
    parts.append(
        f"[2:a]atrim=0:{MUSIC_LENGTH - 1}[m1];[3:a]atrim=0:{MUSIC_LENGTH - 1}[m2];"
        f"[m1][m2]acrossfade=d={LOOP_FADE}:c1=tri:c2=tri,volume={MUSIC_GAIN}dB,"
        f"atrim=0:{total:.3f},afade=t=out:st={total - TAIL:.3f}:d={TAIL}[music]"
    )
    parts.append("[voice]alimiter=limit=0.89:level=disabled[limited]")
    parts.append(
        f"[limited][music]amix=inputs=2:normalize=0:duration=longest,"
        f"alimiter=limit=0.89:level=disabled,atrim=0:{total:.3f}[mix]"
    )
    graph = ";".join(parts)
    subprocess.run(
        ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", *inputs,
         "-filter_complex", graph,
         "-map", "[mix]", "-ar", "48000", "-b:a", "128k", out],
        check=True,
    )
    return total


if __name__ == "__main__":
    page = json.load(open(PAGE))
    texts = [[s["text"] for s in b["sentences"]] for b in page["blocks"]]
    clips, blocks, spoken = layout(texts)
    with tempfile.TemporaryDirectory() as folder:
        mix = os.path.join(folder, "mix.mp3")
        total = build(clips, spoken, mix)
        page["voiceOffset"] = LEAD_IN
        page["duration"] = round(total, 1)
        for block, times in zip(page["blocks"], blocks):
            # The first whole second inside the question, so seeking there lands in it.
            at = math.ceil(LEAD_IN + times["ask"][0]) if times["ask"] else 0
            block["time"] = f"{at // 60:02d}:{at % 60:02d}"
            block["voiceStart"] = times["voiceStart"]
            if times["ask"]:
                block["ask"] = times["ask"]
            for sentence, voice, words in zip(block["sentences"], times["voice"], times["words"]):
                sentence["voice"] = voice
                sentence["words"] = words
        with open(PAGE, "w") as out:
            json.dump(page, out, indent=2, ensure_ascii=False)
            out.write("\n")
        # The page's recording is replaced last, once its timings are written, so a
        # run that stops part way leaves the old recording with the old timings.
        shutil.move(mix, SERVED)
    print(f"{total:.1f} s; now run: bunx biome format --write {PAGE}")
