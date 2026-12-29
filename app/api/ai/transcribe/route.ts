import { AiError } from '@/lib/ai/errors';
import { handle } from '@/lib/ai/route';
import { MAX_AUDIO } from '@/lib/ai/schema';

export const maxDuration = 120;

export const POST = (request: Request) =>
  handle(request, async (ai) => {
    // Form data adds a little around the audio itself.
    if (Number(request.headers.get('content-length')) > MAX_AUDIO + 10_000) throw new AiError('too_large');
    const audio = (await request.formData()).get('audio');
    if (!(audio instanceof File)) throw new AiError('failed');
    if (audio.size > MAX_AUDIO) throw new AiError('too_large');
    if (!audio.size) throw new AiError('nothing_heard');
    const text = (await ai.transcribe(audio, request.signal)).trim();
    if (!text) throw new AiError('nothing_heard');
    return { text };
  });
