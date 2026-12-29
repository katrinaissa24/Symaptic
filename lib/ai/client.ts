import type { z } from 'zod';
import { useSettings } from '@/lib/store/settings';
import { AiError, CODES, type Code } from './errors';

const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((done, stop) => {
    const t = setTimeout(done, ms);
    signal.addEventListener('abort', () => { clearTimeout(t); stop(signal.reason); }, { once: true });
  });

async function once<T>(route: string, body: BodyInit | null, schema: z.ZodType<T>, signal: AbortSignal, key: string | null): Promise<T> {
  let response: Response;
  try {
    response = await fetch('/api/ai/' + route, {
      method: 'POST', body, signal, cache: 'no-store',
      headers: { 'x-ai-key': key ?? '', ...(typeof body === 'string' ? { 'Content-Type': 'application/json' } : {}) },
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new AiError('offline');
  }
  const json: unknown = await response.json().catch(() => {
    if (signal.aborted) throw signal.reason;
    return null;
  });
  if (!response.ok) {
    const code = (json as { error?: Code } | null)?.error;
    throw new AiError(code && CODES.includes(code) ? code : response.status === 413 ? 'too_large' : 'failed');
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new AiError('failed');
  return parsed.data;
}

/** Calls one of our own AI routes. A busy or network failure is tried once more after a second. */
export async function callAi<T>(route: string, body: BodyInit | null, schema: z.ZodType<T>, signal: AbortSignal, key = useSettings.getState().key): Promise<T> {
  try {
    return await once(route, body, schema, signal, key);
  } catch (error) {
    if (!(error instanceof AiError) || !['busy', 'offline'].includes(error.code)) throw error;
    await pause(1000, signal);
    return once(route, body, schema, signal, key);
  }
}
