import 'server-only';
import { AiError, type Code } from './errors';
import { codeFor, openAiProvider } from './openai';
import type { AiProvider } from './provider';

const STATUS: Record<Code, number> = { bad_key: 401, no_credit: 402, busy: 503, offline: 502, too_large: 413, nothing_heard: 422, failed: 500 };

const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

function sameOrigin(request: Request) {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  const origin = request.headers.get('origin');
  try { return !!origin && new URL(origin).host === request.headers.get('host'); } catch { return false; }
}

/** Shared by every AI route: same-origin only, key from the header, never cached, never logged. */
export async function handle(request: Request, work: (ai: AiProvider) => Promise<unknown>) {
  if (!sameOrigin(request)) return reply({ error: 'failed' }, 403);
  const key = request.headers.get('x-ai-key')?.trim();
  if (!key || !/^[\x21-\x7e]{1,400}$/.test(key)) return reply({ error: 'bad_key' }, 401);
  try {
    return reply(await work(openAiProvider(key)));
  } catch (error) {
    const code = codeFor(error);
    return reply({ error: code }, STATUS[code]);
  }
}

export async function readJson<T>(request: Request, schema: { safeParse(v: unknown): { success: true; data: T } | { success: false } }) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw new AiError('failed');
  return parsed.data;
}
