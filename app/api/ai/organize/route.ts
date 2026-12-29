import { handle, readJson } from '@/lib/ai/route';
import { OrganizeRequest } from '@/lib/ai/schema';

export const maxDuration = 60;

export const POST = (request: Request) => handle(request, async (ai) => ai.organize(await readJson(request, OrganizeRequest), request.signal));
