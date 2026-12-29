import 'server-only';
import OpenAI, { APIConnectionError, APIConnectionTimeoutError, APIError } from 'openai';
import { zodTextFormat } from 'openai/helpers/zod';
import type { z } from 'zod';
import { AiError, type Code } from './errors';
import { MODELS } from './models';
import { NUDGE, ORGANIZE, TRANSCRIBE } from './prompt';
import type { AiProvider } from './provider';
import { Nudges, Organized } from './schema';

export function codeFor(error: unknown): Code {
  if (error instanceof AiError) return error.code;
  if (error instanceof APIConnectionTimeoutError) return 'failed';
  if (error instanceof APIConnectionError) return 'offline';
  if (error instanceof APIError) {
    if (error.status === 401 || error.status === 403) return 'bad_key';
    if (error.status === 402 || /quota|billing|credit/.test(`${error.code} ${error.type}`)) return 'no_credit';
    if (error.status === 413) return 'too_large';
    if (error.status === 429 || (error.status ?? 0) >= 500) return 'busy';
  }
  return 'failed';
}

export function openAiProvider(apiKey: string): AiProvider {
  // The address is fixed so nothing in the environment can send a person's key elsewhere.
  // Logging is off because the library's debug log would include the request body.
  const client = new OpenAI({ apiKey, baseURL: 'https://api.openai.com/v1', organization: null, project: null, maxRetries: 0, logLevel: 'off' });

  async function ask<T extends z.ZodType>(model: string, instructions: string, input: unknown, schema: T, name: string, effort: 'none' | 'low', timeout: number, signal: AbortSignal) {
    const reply = await client.responses.parse(
      { model, instructions, input: JSON.stringify(input), store: false, reasoning: { effort }, text: { format: zodTextFormat(schema, name) } },
      { signal, timeout },
    );
    if (!reply.output_parsed) throw new AiError('failed');
    return reply.output_parsed as z.infer<T>;
  }

  return {
    async checkKey(signal) {
      await client.models.list({ signal, timeout: 10_000 });
    },
    async transcribe(file, signal) {
      const reply = await client.audio.transcriptions.create(
        { model: MODELS.transcribe, file, languages: ['en', 'ar', 'fr'], prompt: TRANSCRIBE },
        { signal, timeout: 120_000 },
      );
      return reply.text;
    },
    organize: ({ transcript, target, items }, signal) =>
      ask(MODELS.organize, ORGANIZE, target === 'this' ? { transcript, target, items } : { transcript, target }, Organized, 'organized', 'low', 60_000, signal),
    async nudge(request, signal) {
      return (await ask(MODELS.nudge, NUDGE, request, Nudges, 'nudges', 'none', 10_000, signal)).questions;
    },
  };
}
