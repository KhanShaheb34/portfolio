import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

/** How many questions: one address a minute, one address a day, everyone a day. */
const PER_MINUTE = 5;
const PER_DAY = 30;
const SITE_PER_DAY = 500;
/** One key for the whole site's allowance. */
const EVERYONE = 'all';

type Count = { success: boolean; reason?: string };
type Window = { limit: (key: string) => Promise<Count> };
export type Windows = { minute: Window; day: Window; site: Window };

/** `off`: no store is set up, so nothing can be counted and nothing is answered. */
export type Verdict =
  | { ok: true }
  | { ok: false; reason: 'ip' | 'global' | 'off' };

/**
 * One address first, the whole site last: a visitor who is turned away must
 * not use up what is left for everyone else.
 */
export async function judge(ip: string, windows: Windows): Promise<Verdict> {
  const minute = await windows.minute.limit(ip);
  if (uncounted(minute)) {
    return { ok: false, reason: 'off' };
  }
  if (!minute.success) {
    return { ok: false, reason: 'ip' };
  }
  const day = await windows.day.limit(ip);
  if (uncounted(day)) {
    return { ok: false, reason: 'off' };
  }
  if (!day.success) {
    return { ok: false, reason: 'ip' };
  }
  const site = await windows.site.limit(EVERYONE);
  if (uncounted(site)) {
    return { ok: false, reason: 'off' };
  }
  return site.success ? { ok: true } : { ok: false, reason: 'global' };
}

/**
 * The library lets a question through when the store is slow to answer. A
 * question that was not counted is not answered.
 */
function uncounted(count: Count): boolean {
  return count.reason === 'timeout';
}

let connected: Windows | null = null;

let opened: Redis | null | undefined;

/**
 * The store, under either pair of names Upstash gives a Vercel project.
 * Opened once and reused. Throws when the address is not one.
 */
export function store(): Redis | null {
  if (opened === undefined) {
    const url =
      process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
    const token =
      process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
    opened = url && token ? new Redis({ url, token }) : null;
  }
  return opened;
}

function connect(): Windows | null {
  const redis = store();
  if (!redis) {
    return null;
  }
  const window = (name: string, count: number, span: '1 m' | '1 d') =>
    new Ratelimit({
      redis,
      prefix: `ask:${name}`,
      limiter: Ratelimit.slidingWindow(count, span),
    });
  return {
    minute: window('minute', PER_MINUTE, '1 m'),
    day: window('day', PER_DAY, '1 d'),
    site: window('site', SITE_PER_DAY, '1 d'),
  };
}

/** May this address ask another question now? */
export function checkLimit(ip: string): Promise<Verdict> {
  connected ??= connect();
  if (!connected) {
    return Promise.resolve({ ok: false, reason: 'off' });
  }
  return judge(ip, connected);
}
