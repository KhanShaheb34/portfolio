# shakirul.com

My personal site. Every page is a short conversation on the left that becomes notes on the right, the way a meeting agent turns talk into notes.

Built with Next.js 16, React 19, TypeScript, Tailwind CSS 4 and Bun. Live at [shakirul.com](https://shakirul.com).

## Run it

You need [Bun](https://bun.sh).

```bash
bun install
bun dev
```

The site is at <http://localhost:3000>. It needs no environment variables.

| Command            | What it does                                                 |
| ------------------ | ------------------------------------------------------------ |
| `bun run build`    | Builds for production                                        |
| `bun start`        | Serves the build                                             |
| `bun run lint`     | Checks lint and formatting (Ultracite, on Biome)             |
| `bun run format`   | Formats the code                                             |
| `bun run test`     | Runs the unit tests                                          |
| `bun run test:e2e` | Builds the site, serves it on port 3001, runs the browser tests |

## Where things are

| Path                         | What is there                                              |
| ---------------------------- | ---------------------------------------------------------- |
| `src/data/`                  | The text of the site, as JSON                              |
| `src/app/posts/`             | Articles, as MDX                                           |
| `src/components/transcript/` | The pieces every page is made of                           |
| `src/components/home/`       | The home conversation: playback, Listen, the Ask box       |
| `src/components/site/`       | Header, footer, the look picker, the skies                 |
| `src/lib/tea-hills.ts`       | The footer painting                                        |
| `src/lib/ask/`               | What the Ask box runs on the server                        |
| `design/`                    | The original brief and boards, and the audio sources       |
| `resume/`                    | The source of the resume PDF. Its first lines say how to render it |

## Change the content

- **Projects and jobs.** Edit `projects.json` and `experiences.json`. `highlight` marks a phrase of the description in peach. A line repeated in `pending` gets an empty box under "What happened".
- **About and photos.** Edit `portfolio.json` and `photos.json`.
- **Articles.** Copy a folder in `src/app/posts/`, then add the post to the list in `src/lib/blog.ts`. A `mermaid` code block becomes a diagram. Code is coloured for the languages listed in `src/lib/highlight.ts`.
- **The home conversation.** Edit `conversation.json`. The words are tied to the recording, so after changing a spoken line you need a new voice take. `python3 design/audio/mix.py` then rebuilds the recording and writes its timings into the file. It needs ffmpeg.
- **Colours.** They are CSS variables at the top of `src/app/globals.css`.

## Environment variables

All of these are optional. Put them in `.env.local`.

| Variable                                             | What it is for                                                                                 |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `ASK_ENABLED=1`                                      | Shows the Ask box. Read at build time, so redeploy after changing it                           |
| `AI_GATEWAY_API_KEY`                                 | The model, through the Vercel AI Gateway. Not needed on Vercel, which uses the project's token |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | The store for rate limits and saved answers                                                    |
| `NEXT_PUBLIC_POSTHOG_KEY`                            | Analytics. Without it the library is never downloaded                                          |
| `SITE_URL`                                           | The address of a preview on its own domain, so shared links point there                        |

### The Ask box

It needs the first three. Without a model or a store it answers "Not sent." and the rest of the site works as usual.

It answers from the site's own text and `src/data/ask-notes.json`. Anything in that file can reach a visitor, so keep private details out of it.

Limits are in `src/lib/ask/limit.ts`: 5 questions a minute and 30 a day per address, 500 a day for the site. Set a budget on the gateway too. Answers are kept for a week. Changing the site's text or the notes forgets them.

With a PostHog key, the server records each answered question with email addresses and phone numbers removed. It is not tied to a visitor.

## License

[MIT](LICENSE)
