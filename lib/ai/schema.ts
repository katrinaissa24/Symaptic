import { z } from 'zod';

// zod speeds itself up with eval, which our security policy forbids.
z.config({ jitless: true });

export const MAX_TRANSCRIPT = 20_000;
export const MAX_AUDIO = 4 * 1024 * 1024;

const Slim = z.object({ id: z.string().max(100), parent: z.string().max(100).nullable(), text: z.string().max(400) });
export type SlimItem = z.infer<typeof Slim>;

export const OrganizeRequest = z.object({
  transcript: z.string().trim().min(1).max(MAX_TRANSCRIPT),
  target: z.enum(['this', 'new', 'sprint']),
  items: z.array(Slim).max(5000).default([]),
});
export type OrganizeRequest = z.infer<typeof OrganizeRequest>;
export type Target = OrganizeRequest['target'];

export const Organized = z.object({
  title: z.string().nullable(), // only for 'new'
  groups: z.array(z.object({
    parentId: z.string().nullable(), // an existing item, or null for a new branch
    name: z.string().nullable(), // the new branch's name when parentId is null
    thoughts: z.array(z.string()),
  })),
});
export type Organized = z.infer<typeof Organized>;

export const NudgeRequest = z.object({
  view: z.enum(['map', 'sprint', 'list']),
  items: z.array(Slim).max(5000),
  quick: z.array(z.string().max(400)).max(1000),
  selectedId: z.string().max(100).nullable(),
  recentIds: z.array(z.string().max(100)).max(5),
  asked: z.array(z.object({ text: z.string().max(400), worked: z.boolean() })).max(20),
});
export type NudgeRequest = z.infer<typeof NudgeRequest>;

export const Nudges = z.object({ questions: z.array(z.string()) });
export const Checked = z.object({ ok: z.literal(true) });
export const Transcript = z.object({ text: z.string() });
