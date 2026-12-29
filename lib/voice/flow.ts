// The mic panel's steps, from recording to thoughts on the map.
import { create } from 'zustand';
import { addToMap, flat, newMap } from '@/lib/ai/apply';
import { callAi } from '@/lib/ai/client';
import { AiError, MESSAGES, type Code } from '@/lib/ai/errors';
import { MAX_AUDIO, MAX_TRANSCRIPT, Organized, Transcript, type Target } from '@/lib/ai/schema';
import { arrivals, board, calm } from '@/lib/board/bridge';
import { count } from '@/lib/map/text';
import { added, addQuick, change, commitEdit, createFile, greet, items, onLeave, say, useApp } from '@/lib/store/files';
import { useSettings } from '@/lib/store/settings';
import { Recorder } from './recorder';

export type Voice = {
  step: 'key' | 'listen' | 'transcribe' | 'sort' | 'type';
  to: 'this' | 'new';
  text: string;
  message: string | null; // shown instead of the usual line
  retry: 'send' | 'record' | null; // what "Try again" does
  ready: boolean; // there is something recorded to organize
};

export const useVoice = create<{ voice: Voice | null }>()(() => ({ voice: null }));
const BLANK: Voice = { step: 'listen', to: 'this', text: '', message: null, retry: null, ready: false };

let mic: Recorder | null = null;
let sound: Blob | null = null;
let work: AbortController | null = null;
let whenKeyed: (() => void) | null = null;
let goTo: (path: string) => void = () => {};

export const setNavigator = (fn: (path: string) => void) => { goTo = fn; };
export const recorder = () => mic;
const put = (next: Partial<Voice>) => useVoice.setState((s) => ({ voice: { ...(s.voice ?? BLANK), ...next } }));

/** Stops the mic and any request, and drops everything. Nothing late can be applied after this. */
export function cancelVoice() {
  mic?.cancel();
  mic = null;
  sound = null;
  work?.abort();
  work = null;
  whenKeyed = null;
  useVoice.setState({ voice: null });
}
onLeave(cancelVoice);

/** The key form, inside the mic panel's place. Once the key works, `then` runs. */
export function askForKey(message: string, then: () => void) {
  whenKeyed = then;
  put({ step: 'key', message, retry: null });
}

export function keySaved() {
  const then = whenKeyed;
  whenKeyed = null;
  const { voice } = useVoice.getState();
  if (!sound && !voice?.text) useVoice.setState({ voice: null });
  then?.();
}

export function speak() {
  cancelVoice();
  commitEdit();
  useApp.setState({ wheel: null, notes: null, toast: null });
  if (useSettings.getState().key) void record();
  else askForKey('Add your AI key to use the mic', record);
}

export async function record() {
  mic?.cancel();
  sound = null;
  const mine = (mic = new Recorder());
  put({ step: 'listen', text: '', message: null, retry: null, ready: false });
  try {
    await mine.start((full) => {
      if (mic !== mine) return;
      if (full) put({ message: 'That’s 10 minutes. Press Organize.' });
    });
    if (mic === mine) put({ ready: true });
  } catch {
    if (mic !== mine) return;
    mic = null;
    put({ step: 'type', message: null });
  }
}

export const setSpoken = (text: string) => put({ text });
export const setPlace = (to: Voice['to']) => put({ to });

/** Runs one stretch of AI work. A cancel, or leaving the file, makes its result count for nothing. */
async function working(job: (signal: AbortSignal, live: () => boolean) => Promise<void>) {
  work?.abort();
  const mine = (work = new AbortController());
  const live = () => work === mine && !mine.signal.aborted;
  try {
    await job(mine.signal, live);
  } catch (error) {
    if (live()) failed(error instanceof AiError ? error.code : 'failed');
  }
}

export function organize() {
  const { voice } = useVoice.getState();
  if (!voice) return;
  if (voice.step === 'type') {
    if (voice.text.trim()) void working((signal, live) => sort(voice.text.trim(), signal, live));
    return;
  }
  void working(async (signal, live) => {
    if (mic) {
      const done = mic;
      put({ step: 'transcribe', message: null, retry: null });
      const blob = await done.finish();
      if (!live()) return;
      sound = blob;
      mic = null;
    }
    await transcribe(signal, live);
  });
}

async function transcribe(signal: AbortSignal, live: () => boolean) {
  if (!sound?.size) throw new AiError('nothing_heard');
  if (sound.size > MAX_AUDIO) throw new AiError('too_large');
  put({ step: 'transcribe', message: null, retry: null });
  const form = new FormData();
  form.set('audio', sound, sound.type.includes('mp4') ? 'speech.mp4' : 'speech.webm');
  const text = (await callAi('transcribe', form, Transcript, signal)).text.trim();
  if (!live()) return;
  if (!text) throw new AiError('nothing_heard');
  sound = null;
  put({ text });
  await sort(text, signal, live);
}

async function sort(text: string, signal: AbortSignal, live: () => boolean) {
  const target: Target = useApp.getState().view === 'sprint' ? 'sprint' : (useVoice.getState().voice?.to ?? 'this');
  if (text.length > MAX_TRANSCRIPT) throw new AiError('too_large');
  put({ step: 'sort', message: null, retry: null });
  const slim = target === 'this' ? items().filter((n) => n.text).map(({ id, parent, text }) => ({ id, parent, text })) : [];
  const reply = await callAi('organize', JSON.stringify({ transcript: text, target, items: slim }), Organized, signal);
  if (live()) apply(reply, target);
}

function apply(reply: Organized, target: Target) {
  // Whatever is being typed is kept first, so the result lands on the map as it is now.
  commitEdit();
  if (target === 'sprint') {
    const thoughts = flat(reply);
    if (!thoughts.length) throw new AiError('nothing_heard');
    addQuick(thoughts, false);
    cancelVoice();
    return;
  }
  if (target === 'new') {
    const made = newMap(reply);
    if (!made.thoughts) throw new AiError('nothing_heard');
    const id = createFile(made.items);
    if (!calm()) made.items.forEach((n, i) => arrivals.set(n.id, { wait: 0.1 + i * 0.09, from: { x: 0, y: 0 } }));
    greet(id, 'New map with ' + count(made.thoughts));
    cancelVoice();
    goTo('/files/' + id);
    return;
  }
  const made = addToMap(items(), reply);
  if (!made.thoughts) throw new AiError('nothing_heard');
  if (!calm() && useApp.getState().view === 'map') made.fresh.forEach((n, i) => arrivals.set(n.id, { wait: 0.05 + i * 0.13 }));
  change({ items: made.items }, { sel: null });
  added(made.fresh.map((n) => n.id));
  say('Added ' + count(made.thoughts), items());
  cancelVoice();
  board.current?.fit();
}

/** Never lose what the person said: show the text if there is any, or keep the recording. */
function failed(code: Code) {
  work = null;
  const text = useVoice.getState().voice?.text ?? '';
  if (code === 'bad_key') {
    useSettings.getState().forget();
    askForKey(MESSAGES.bad_key, () => { void working((signal, live) => (text ? sort(text, signal, live) : transcribe(signal, live))); });
  } else if (text) put({ step: 'type', message: MESSAGES[code], retry: null });
  else if (code === 'nothing_heard' || code === 'too_large' || !sound) {
    sound = null;
    put({ step: 'type', message: MESSAGES[code], retry: 'record' });
  } else put({ step: 'listen', message: MESSAGES[code], retry: 'send', ready: false });
}
