import { handle } from '@/lib/ai/route';

export const POST = (request: Request) =>
  handle(request, async (ai) => {
    await ai.checkKey(request.signal);
    return { ok: true };
  });
