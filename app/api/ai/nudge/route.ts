import { AiError } from '@/lib/ai/errors';
import { usable } from '@/lib/ai/questions';
import { handle, readJson } from '@/lib/ai/route';
import { NudgeRequest } from '@/lib/ai/schema';

export const maxDuration = 15;

export const POST = (request: Request) =>
  handle(request, async (ai) => {
    const body = await readJson(request, NudgeRequest);
    const questions = usable(await ai.nudge(body, request.signal), body.asked.map((q) => q.text));
    if (!questions.length) throw new AiError('failed');
    return { questions };
  });
