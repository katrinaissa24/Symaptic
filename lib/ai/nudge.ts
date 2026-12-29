// "I'm stuck": asks AI for questions about this map, and shows them one at a time.
import { create } from 'zustand';
import { find, upward } from '@/lib/map/tree';
import type { Item } from '@/lib/map/types';
import { items, onAdded, onLeave, quickOf, say, useApp } from '@/lib/store/files';
import { useSettings } from '@/lib/store/settings';
import { askForKey } from '@/lib/voice/flow';
import { callAi } from './client';
import { AiError, MESSAGES } from './errors';
import { usable } from './questions';
import { Nudges, type NudgeRequest } from './schema';

type NudgeState = { question: string | null; thinking: boolean };
export const useNudge = create<NudgeState>()(() => ({ question: null, thinking: false }));

let queue: string[] = [];
let sinceAsked = 0;
let running: AbortController | null = null;

const stop = () => { running?.abort(); running = null; useNudge.setState({ thinking: false }); };

/** Throws away unused questions and brings back the normal placeholder. */
export function clearNudges() {
  queue = [];
  stop();
  useNudge.setState({ question: null });
}

/** Typing while waiting keeps the person's text and drops the question. */
export const typedWhileThinking = () => { if (running) stop(); };

/** The 200 newest thoughts, the selected one, and everything above them. */
export function slimItems(list: Item[], selectedId: string | null) {
  const keep = new Set<string>();
  const add = (n: Item) => { for (const p of upward(list, n)) keep.add(p.id); };
  const real = list.filter((n) => n.text);
  real.slice(-200).forEach(add);
  const sel = find(list, selectedId);
  if (sel) add(sel);
  return real.filter((n) => keep.has(n.id)).map(({ id, parent, text }) => ({ id, parent, text }));
}

function show(question: string) {
  useNudge.setState({ question });
  useApp.setState((s) => ({ memory: { ...s.memory, asked: [...s.memory.asked, { text: question, worked: false }] } }));
}

export async function askNudge() {
  const next = queue.shift();
  if (next) { show(next); return; }
  if (running) return;
  if (!useSettings.getState().key) { askForKey('Add your AI key to get unstuck', askNudge); return; }

  const s = useApp.getState();
  const mine = (running = new AbortController());
  sinceAsked = 0;
  useNudge.setState({ thinking: true, question: null });
  const body: NudgeRequest = {
    view: s.view, items: slimItems(items(), s.sel), quick: quickOf(s).map((q) => q.text), selectedId: s.sel,
    recentIds: s.memory.recent, asked: s.memory.asked.slice(-20),
  };
  try {
    const reply = await callAi('nudge', JSON.stringify(body), Nudges, mine.signal);
    if (running !== mine) return;
    const good = usable(reply.questions, useApp.getState().memory.asked.map((q) => q.text)).slice(0, 3);
    if (!good.length) throw new AiError('failed');
    queue = good.slice(1);
    show(good[0]);
  } catch (error) {
    if (running !== mine) return;
    if (error instanceof AiError && error.code === 'bad_key') {
      useSettings.getState().forget();
      askForKey(MESSAGES.bad_key, askNudge);
    } else say('Couldn’t think of a question. Try again.');
  } finally {
    if (running === mine) stop();
  }
}

onAdded((n) => {
  const { question } = useNudge.getState();
  if (question) {
    useApp.setState((s) => ({ memory: { ...s.memory, asked: s.memory.asked.map((q, i, all) => (i === all.length - 1 ? { ...q, worked: true } : q)) } }));
    useNudge.setState({ question: null });
  }
  sinceAsked += n;
  if (sinceAsked >= 3) clearNudges();
});
onLeave(clearNudges);
useApp.subscribe((s, was) => {
  if (!s.openId || s.openId !== was.openId) return;
  if (s.view !== was.view) clearNudges();
  else if (s.sel !== was.sel) {
    // Unused questions were about the old selection. The one on screen stays until a thought is added.
    queue = [];
    stop();
  }
});
