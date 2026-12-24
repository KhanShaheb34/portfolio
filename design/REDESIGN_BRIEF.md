# shakirul.com redesign: brief for the build

Read this before touching the code. It records the decisions that were made while designing and that the design files alone don't show.

- **Repo:** `KhanShaheb34/portfolio` (Next.js 16 App Router, React 19, TypeScript, Tailwind, Bun, Biome/Ultracite). Follow `AGENTS.md` in the repo, including its note that this Next.js version differs from older ones.
- **Design:** Claude Design canvas "shakirul.com redesign directions". A copy of every board is in `reference/` in this folder.
- **Scope:** restyle and restructure the existing site. Keep the routes, the JSON data, the MDX posts, analytics and SEO files as they are unless this brief says otherwise.

If this brief and a board disagree, the brief wins. If the brief and the repo's JSON disagree about a fact (a link, a date, a name), the JSON wins.

## 1. The idea

Shakirul owns Peaches, a meeting agent that turns a conversation into notes and checklists. The site does the same thing to him: every page is a short conversation on the left that becomes notes on the right.

- **Home** plays the conversation: sentences arrive one at a time, and each one drops a line into the notes.
- **Inner pages** keep the same two columns but show everything at once. Nothing is hidden behind a click or a wait.
- The look is calm: off-white page, near-black text, one peach accent, lots of space.

## 2. Rules that must hold

1. **English only.** No Bengali text anywhere in the interface.
2. **Audio never starts on its own.** The voice plays only after the visitor presses Listen.
3. **No information behind interaction.** With scripts off, or with reduced motion, the full transcript and all notes are visible.
4. **No "mishear" effect.** An earlier idea had words appear wrong and correct themselves. It was dropped.
5. **One template per content type.** One project page, one work page, one article page, all filled from data.
6. **Respect `prefers-reduced-motion`:** no sentence animation, no highlight sweep, footer picture drawn finished.

## 3. Boards and routes

| Board (`reference/`) | Route | Today in the repo |
| --- | --- | --- |
| `Main` | `/` | `src/app/page.tsx` |
| `E2-Projects` | `/projects` | `src/app/projects/page.tsx` |
| `E2-Project` | `/projects/[slug]` | `src/app/projects/[slug]/page.tsx` |
| `E2-Work` | `/work` | `src/app/work/page.tsx` |
| (not drawn, see 8) | `/work/[slug]` | `src/app/work/[slug]/page.tsx` |
| `E2-About` | `/about` | `src/app/about/page.tsx` |
| `Writing` | `/posts` | `src/app/posts/page.tsx` |
| `Post` | `/posts/[slug]` | MDX pages, `src/components/BlogLayout.tsx` |
| `NotFound` | 404 | add `src/app/not-found.tsx` |
| `Footer` | every page | new component |
| `States` | not a page | spec sheet for the Ask box and the home opening |

`Home-Phone`, `Home-Phone-Notes`, `Project-Phone`, `Footer-Phone`, `Home-Dark`, `Home-Phone-Dark` and `Footer-Dark` are the same pages at 390 px or in the dark theme. They import the real boards; they contain no design of their own.

The boards are written in the canvas's own component format (`.dc.html`: markup with `{{holes}}` plus a small script class). Treat them as a precise reference for markup, spacing and behaviour. Rebuild them as React components with Tailwind; do not paste them in. Links between boards (`E2-Projects.dc.html` and so on) stand for the routes above. `/_blob/...` image and audio addresses only work inside the canvas.

## 4. Look

**Colours.** One set of variables, switched by a `dark` class.

| Variable | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--bg` | `#FBFBFA` | `#161514` | page |
| `--ink` | `#1B1B1F` | `#ECEAE6` | text |
| `--muted` | `#62646B` | `#A8A6A0` | questions, labels, secondary text |
| `--panel` | `#F1F0EC` | `#211F1D` | notes panel |
| `--acc` | `#EE8155` | `#F0946C` | link underline, playhead, sun |
| `--hl` | `#FFD9C4` | `#5C3626` | highlight behind a phrase |
| `--hover` | `#B4441C` | `#F6B195` | link hover |
| `--field` | `#FFFFFF` | `#1D1C1A` | text input |
| `--tab` | `#FFFFFF` | `#3A3733` | selected phone tab |
| `--line` | `rgba(27,27,31,.35)` | `rgba(236,234,230,.32)` | input border |
| `--tick` | `rgba(27,27,31,.28)` | `rgba(236,234,230,.3)` | ruler ticks |
| `--hair` | `rgba(27,27,31,.14)` | `rgba(236,234,230,.14)` | hairlines |

**Type.** Instrument Sans (400, 500, 600) for everything; JetBrains Mono 400 for small uppercase labels and timestamps (12 px, letter-spacing .08em). The repo currently loads Fira Mono through `next/font`; replace it. Body answers are 21 px / 1.6, questions 15 px in `--muted`, page titles `clamp(30px, 3.6cqw, 48px)` weight 500.

**Layout.** Content column max 1180 px, side padding `clamp(20px, 5vw, 72px)`. Two columns: transcript (max 660 px) and a notes panel (max 400 px, `--panel`, radius 14 px, padding 32 px). The boards use container queries; one breakpoint at 760 px.

**Theme.** Light by default, a toggle in the header, the choice remembered (the mock does not store it). Whether a first visit should follow the system setting was not decided; following it is the suggestion.

## 5. Home page

Data: `data/conversation.json` in this folder is a proposed file (see 7). It holds the six questions, each answer split into sentences, the highlighted phrases, the notes, and both sets of timings.

**Silent mode (default).** Each question block starts when it scrolls into view. Sentences go waiting (hidden) → speaking (60% opacity, slightly blurred) → final. When the sentence a note follows is final, the note appears in the panel. Timings are the `silent` values, played 1.5 times faster. Status reads "Listening", then "Noted". The second button is "Skip to notes" until everything is final, then "Replay".

**Listen mode.** Pressing Listen plays `audio/conversation-mix` and switches the page to follow the audio clock: a sentence turns "speaking" 0.1 s before its `voice` start and "final" shortly after. Add `voiceOffset` (1.2 s of music lead-in) to every voice time. Buttons read Pause / Resume / Listen again; status reads "Speaking". If the audio fails to load or play, fall back to a plain timer of the same length. Under the buttons: "Listen plays an AI voice over soft music. It never starts on its own."

**Ruler.** A thin tick ruler with a peach playhead shows progress (share of sentences final, or audio position while listening).

**Return visit.** A visitor who has seen the conversation gets it already finished, status "Noted", with Replay. The mock does not store this.

**Phone.** Below 760 px the two columns become two tabs, "Transcript" and "Notes · N", where N counts the notes shown so far.

**Ask box** ("Your turn. Ask something."). The visitor's question and the answer join the transcript, and any facts from the answer join the notes under "You asked". States are drawn on the `States` board: resting, thinking, failed ("Not sent... Your question is still in the box"), and out of scope ("I can only answer from what's on this site...").

## 6. Inner pages and the existing JSON

**Project page** (`E2-Project`) maps one to one onto `src/data/projects.json`:

| JSON field | Where it shows |
| --- | --- |
| `title`, `badge`, `description` | title, label above it, lead |
| `longDescription` | "What is it?" answer |
| `features` | "What does it do?" list |
| `challenges` | "What was hard?" list, hidden when empty |
| `status` | Notes: Status |
| `technologies` | Notes: Stack |
| `impact` | Notes: What happened, as ticked lines |
| `live`, `demo`, `github` | Notes: Links |
| `images[0]` | screenshot, 16:10 cover crop |
| next project in file order | "Next" link at the bottom |

**Projects list** (`E2-Projects`) and **Work list** (`E2-Work`) were hand-written from the site text and are shortened. Build them from `projects.json` and `experiences.json` instead; use the boards for layout only. The repo has twelve projects, three of them `featured: false` (Coterm, Re:sume, Bochon); the board shows nine and says "Nine things". Show all twelve, featured first, and take the count from the data.

**About** (`E2-About`) reads from `portfolio.json` (`academic`, `interests`, `hobbies`, `socialLinks`).

**Writing** (`Writing`) lists the MDX posts through `src/lib/blog.ts`, plus the two outside items on the board (Montu Mia, the Instagram talk).

**Article** (`Post`) is the MDX layout: the article on the left, notes on the right with "The short version", "The analogy", the published date and "More like this". Keep Mermaid and code highlighting working.

## 7. Data the design needs that the repo lacks

| Need | Proposal |
| --- | --- |
| The home conversation | add `src/data/conversation.json` (start from `data/conversation.json` here) |
| Unticked "What happened" lines, such as "No outside users yet" | optional `pending: string[]` on a project; the board uses it for `ramble` and `avro-silicon` |
| The peach highlight on list pages | optional `highlight: string` on projects and experiences, a phrase that occurs in `description`; no highlight when absent |
| "The short version" on articles | optional `summary: string[]` in post frontmatter; hide the block when absent |

## 8. Not drawn yet

- **Work detail page** (`/work/[slug]`). Use the project template: `longDescription` as the first answer, `responsibilities` as "What did you do?", and notes for `duration`, `location`, `type`, `technologies` and `achievements`.
- **Projects and Work lists rebuilt from JSON** (see 6).
- **Footer on the pages.** It exists only as its own boards. Assume it closes every page; confirm with Shakirul.
- **Favicon, share image, logo.** An ambigram of "shakirul" was discussed and not made.
- **The page following the voice.** While listening, the page does not scroll to the sentence being spoken. Wanted, not designed.

## 9. Footer

Top part: "End of transcript", "Thanks for listening.", the email, and two link lists (Pages, Elsewhere). Take the Elsewhere links from `portfolio.json`.

Bottom part: tea hills near Sylhet, painted in about 50,000 dots on a canvas, growing up from the bottom edge once when the footer scrolls into view. `footer/tea-hills.js` is the drawing lifted out of the board as a plain module with no dependencies: `mountTeaHills(canvas, { background })`, then `setBackground()` on theme change and `destroy()` on unmount. Canvas size: width 100%, height `clamp(280px, 27vw, 400px)`. Two small captions sit on the picture: the copyright line and "Tea hills, Sylhet".

## 10. What is only a mock

| In the design | In the real site |
| --- | --- |
| Ask box matches four fixed answers by keyword | a server route that answers only from the site's own content, with a rate limit and a spending cap; never invents facts; out-of-scope questions get the fixed line |
| Theme and return visit are not stored | store both in the browser |
| Voice is an AI voice (ElevenLabs, "Archel"), chosen as a first version | may be replaced by Shakirul's own recording later; the sentence timings would then need redoing |
| Resume link | keep the existing `/resume` redirect to `public/Resume.pdf` |

The repo has no backend or environment variables today. The Ask route is the only part that needs one; build it last and keep the page working without it (suggestions hidden, email shown).

## 11. Suggested order

1. Tokens, fonts, header, theme toggle, page shell.
2. Project template, then Projects and Work lists and the Work template, all from JSON.
3. About, Writing, Article, 404.
4. Home in its finished state, then silent playback, then Listen.
5. Footer.
6. Ask route.

Check each page at 390 px and in the dark theme, and run `bun run lint` and `bun run test:e2e` as the repo expects.

## 12. Files in this folder

| Path | What it is |
| --- | --- |
| `REDESIGN_BRIEF.md` | this file |
| `data/conversation.json` | proposed home page data with timings |
| `footer/tea-hills.js` | the footer drawing as a standalone module |
| `audio/conversation-mix.m4a`, `.mp3` | voice over music, 86.2 s, the file Listen plays |
| `audio/voice-only.mp3`, `audio/music-only.mp3` | the two tracks before mixing |
| `reference/*.dc.html`, `reference/canvas.json` | every board from the canvas |
