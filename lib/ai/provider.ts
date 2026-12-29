import type { NudgeRequest, Organized, OrganizeRequest } from './schema';

/** The one door for AI. Each call throws an AiError when it fails. */
export interface AiProvider {
  checkKey(signal: AbortSignal): Promise<void>;
  transcribe(file: File, signal: AbortSignal): Promise<string>;
  organize(request: OrganizeRequest, signal: AbortSignal): Promise<Organized>;
  nudge(request: NudgeRequest, signal: AbortSignal): Promise<string[]>;
}
