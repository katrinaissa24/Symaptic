export const CODES = ['bad_key', 'no_credit', 'busy', 'offline', 'too_large', 'nothing_heard', 'failed'] as const;
export type Code = (typeof CODES)[number];

export class AiError extends Error {
  constructor(public code: Code) {
    super(code);
  }
}

export const MESSAGES: Record<Code, string> = {
  bad_key: 'Your AI key stopped working. Add a new one.',
  no_credit: 'Your AI account is out of credit.',
  busy: 'The AI is busy. Try again in a moment.',
  offline: 'No connection. Your words are still here.',
  too_large: 'That recording is too long. Try a shorter one.',
  nothing_heard: 'I didn’t catch anything. Try again, or type it.',
  failed: 'That didn’t work. Your words are still here.',
};
