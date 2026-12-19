import { parseQuestion } from '@/lib/ask/schema';

const BAD_REQUEST = 400;
const UNAVAILABLE = 503;

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

/**
 * POST /api/ask { question } → 200 AskReply | 400 | 503.
 * The answering code is not wired up yet, so every well-formed question gets
 * 503 and the Ask box shows its "Not sent." line.
 */
export async function POST(request: Request) {
  const parsed = parseQuestion(await readJson(request));
  if (!parsed.ok) {
    return Response.json({ error: 'bad_request' }, { status: BAD_REQUEST });
  }
  return Response.json({ error: 'unavailable' }, { status: UNAVAILABLE });
}
