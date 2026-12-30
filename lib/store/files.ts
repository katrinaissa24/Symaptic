import { create } from 'zustand';
import { arrivals, board, calm } from '@/lib/board/bridge';
import * as edits from '@/lib/map/edits';
import { arrange, arrangeAll } from '@/lib/map/layout';
import { spawn } from '@/lib/map/placement';
import { find, under } from '@/lib/map/tree';
import { newId, SPRINT_SECONDS, type Item, type MapFile, type Note, type Point, type Quick, type Side } from '@/lib/map/types';
import { repository } from './repository';

export type View = 'map' | 'sprint' | 'list';
export type WheelMode = 'menu' | 'board' | 'shape' | 'branch' | 'color' | 'grid';
export type Wheel = { id: string | null; mode: WheelMode; x: number; y: number; spot: Point; picked?: boolean };
export type Toast = { text: string; undoFor?: Item[] };
/** What the "I'm stuck" questions learn from. Kept in memory with the file. */
export type Memory = { asked: { text: string; worked: boolean }[]; recent: string[] };

type Snapshot = { items: Item[]; updatedAt: string; past: Item[][]; future: Item[][] };
type How = 'step' | 'merge' | 'silent';

const EMPTY: Item[] = [];
const NO_QUICK: Quick[] = [];
const now = () => new Date().toISOString();
const byNewest = (a: MapFile, b: MapFile) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0);

const clean = {
  view: 'map' as View, sel: null as string | null, editing: null as string | null, draft: '', blank: null as Snapshot | null,
  past: [] as Item[][], future: [] as Item[][], wheel: null as Wheel | null, notes: null as string | null,
  link: null as { from: string; to: string } | null, ghosts: EMPTY, left: SPRINT_SECONDS, endAt: null as number | null,
  toast: null as Toast | null, focus: null as { id: string } | null, memory: { asked: [], recent: [] } as Memory,
};

export type State = typeof clean & {
  files: MapFile[];
  loaded: boolean;
  openId: string | null;
  hinted: boolean;
  unsaved: string[]; // files the browser refused to store
  memories: Record<string, Memory>;
};

export const useApp = create<State>()(() => ({ ...clean, files: [], loaded: false, openId: null, hinted: false, unsaved: [], memories: {} }));
const get = useApp.getState;
const set = useApp.setState;

export const openFileOf = (s: State) => s.files.find((f) => f.id === s.openId);
export const itemsOf = (s: State) => openFileOf(s)?.items ?? EMPTY;
export const quickOf = (s: State) => openFileOf(s)?.sprint.quick ?? NO_QUICK;
/** How long a sprint in the open file lasts. */
export const sprintLength = (s: State) => openFileOf(s)?.sprint.total ?? SPRINT_SECONDS;
export const items = () => itemsOf(get());

const isUntouched = (f: MapFile) => f.items.length === 1 && f.items[0].text === 'Untitled' && !f.sprint.quick.length;
/** True when a reload would lose something, because the browser could not save it. */
export const hasUnsaved = (s: State) => s.files.some((f) => s.unsaved.includes(f.id) && !isUntouched(f));

function store(file: MapFile) {
  const { id } = file;
  repository.put(file).then(
    () => { if (get().unsaved.includes(id)) set((s) => ({ unsaved: s.unsaved.filter((x) => x !== id) })); },
    () => { if (!get().unsaved.includes(id)) set((s) => ({ unsaved: [...s.unsaved, id] })); },
  );
}

function save(file: MapFile, extra?: Partial<State>) {
  set((s) => ({ files: s.files.map((f) => (f.id === file.id ? file : f)), ...extra }));
  store(file);
}

/**
 * The one door for edits. Every change to a map passes through here.
 * step: one undo step. merge: joins the step before it. silent: not an undo step.
 */
export function change(patch: { items?: Item[]; sprint?: MapFile['sprint'] }, extra: Partial<State> = {}, how: How = 'step') {
  const s = get();
  const file = openFileOf(s);
  if (!file) return;
  const history = patch.items && how === 'step' ? { past: [...s.past.slice(-49), file.items], future: [] } : {};
  save({ ...file, ...patch, updatedAt: now() }, { ...history, link: null, ...extra });
}

// ---------- files ----------
export async function loadFiles() {
  if (get().loaded) return;
  const all = await repository.list();
  // A new map that was closed before anything was added is not worth keeping.
  const stored = all.filter((f) => !isUntouched(f));
  all.filter((f) => isUntouched(f) && !get().files.some((g) => g.id === f.id)).forEach((f) => void repository.remove(f.id));
  set((s) => ({ loaded: true, files: [...s.files, ...stored.filter((f) => !s.files.some((g) => g.id === f.id))].sort(byNewest) }));
}

/** Takes in a file as another tab left it, so the two tabs do not overwrite each other. */
function takeIn(file: MapFile) {
  const s = get();
  if (!s.loaded || (isUntouched(file) && !s.files.some((f) => f.id === file.id))) return;
  const files = [file, ...s.files.filter((f) => f.id !== file.id)].sort(byNewest);
  // Undo steps from before would wipe out the other tab's work.
  const open = s.openId === file.id && { past: [], future: [], blank: null, link: null, ...(s.endAt === null && { left: file.sprint.left }), ...goneNow(s, file.items) };
  set({ files, ...open });
}
export const followOtherTabs = () => repository.watch(takeIn);

export async function rereadFiles() {
  const mine = get().files;
  (await repository.list()).filter((f) => (mine.find((g) => g.id === f.id)?.updatedAt ?? '') < f.updatedAt).forEach(takeIn);
}

/** The page may be about to close: keep what is being typed, and the time left on the clock. */
export function settleWork() {
  commitEdit();
  pauseClock();
}

export function createFile(list: Item[]): string {
  const at = now();
  const file: MapFile = { id: newId(), createdAt: at, updatedAt: at, items: list, sprint: { quick: [], left: SPRINT_SECONDS } };
  set((s) => ({ files: [file, ...s.files] }));
  store(file);
  return file.id;
}

let startNaming: string | null = null;
export function startNewMap() {
  startNaming = createFile([{ id: 'root', parent: null, text: 'Untitled', x: 0, y: 0 }]);
  return startNaming;
}

let greeting: { id: string; text: string } | null = null;
/** A message to show once this file opens. */
export const greet = (id: string, text: string) => { greeting = { id, text }; };

let leaving: ReturnType<typeof setTimeout> | undefined;
const leaveHooks = new Set<() => void>();
/** Runs whenever the open file is left, by any route. */
export const onLeave = (fn: () => void) => { leaveHooks.add(fn); };

export function openFile(id: string, view: View) {
  clearTimeout(leaving);
  const s = get();
  if (s.openId === id) return true;
  if (s.openId) leaveFile(s.openId);
  const file = get().files.find((f) => f.id === id);
  if (!file) return false;
  const naming = startNaming === id;
  startNaming = null;
  set({
    ...clean, openId: id, view, left: file.sprint.left, memory: get().memories[id] ?? clean.memory,
    ...(naming ? { sel: 'root', editing: 'root', draft: 'Untitled' } : {}),
  });
  if (greeting?.id === id) say(greeting.text);
  greeting = null;
  return true;
}

/** Leaving waits a moment, so React's development double mount does not close the file. */
export function leaveSoon(id: string) {
  clearTimeout(leaving);
  leaving = setTimeout(() => leaveFile(id), 0);
}

export function leaveFile(id: string) {
  if (get().openId !== id) return;
  leaveHooks.forEach((fn) => fn());
  commitEdit();
  pauseClock();
  clearTimeout(toasting);
  const s = get();
  const file = openFileOf(s);
  const gone = file && isUntouched(file);
  if (gone) void repository.remove(id);
  const files = s.files.filter((f) => f.id !== id || !gone).sort(byNewest);
  set({ ...clean, files, openId: null, memories: { ...s.memories, [id]: s.memory } });
}

export function setView(view: View) {
  if (get().view === view) return;
  commitEdit();
  set({ view, wheel: null, notes: null, link: null, focus: null });
}

// ---------- selecting and typing ----------
export const select = (sel: string | null) => set((s) => ({ sel, link: null, notes: sel && s.notes === sel ? sel : null }));
const goneNow = (s: State, list: Item[]) => ({ sel: s.sel && find(list, s.sel) ? s.sel : null });

export function rename(id: string) {
  commitEdit();
  const n = find(items(), id);
  if (n) set({ sel: id, editing: id, draft: n.text, blank: null, wheel: null, link: null, notes: null });
}

export const setDraft = (draft: string) => set({ draft });

function startBlank(n: Item) {
  const s = get();
  const file = openFileOf(s)!;
  const blank: Snapshot = { items: file.items, updatedAt: file.updatedAt, past: s.past, future: s.future };
  change({ items: [...file.items, n] }, { sel: n.id, editing: n.id, draft: '', blank, wheel: null, notes: null });
  board.current?.reveal(n);
}

/** Add a blank thought under a parent and start typing in it. */
export function begin(parentId: string, spot?: Point | null, side?: Side) {
  commitEdit();
  if (!find(items(), parentId)) return;
  board.current?.bubble(parentId);
  startBlank(spawn(items(), parentId, '', spot, side));
}

/** A new main topic, a loose thought or plain text, dropped where the person clicked. */
export function plant(kind: 'Main topic' | 'Thought' | 'Text', spot: Point) {
  commitEdit();
  const n = edits.plant(items(), kind, spot);
  arrivals.set(n.id, { wait: 0, from: spot });
  startBlank(n);
}

/** Finish typing. keep false means Escape: the old text returns, or a new blank thought goes. */
export function commitEdit({ keep = true, refocus = false } = {}) {
  const { editing, draft, blank, focus } = get();
  if (!editing) return;
  const list = items();
  const me = find(list, editing);
  const text = keep ? draft.trim() : (me?.text ?? '');
  const done: Partial<State> = { editing: null, draft: '', blank: null, focus: refocus ? { id: editing } : focus };
  if (!me) { set(done); return; }
  if (me.text) {
    if (text && text !== me.text) change({ items: edits.patch(list, me.id, { text }) }, done);
    else set(done);
  } else if (text) {
    // The first words belong to the same undo step as creating the thought.
    change({ items: edits.patch(list, me.id, { text }) }, done, 'silent');
    added([me.id]);
  } else {
    const next: Partial<State> = { ...done, sel: me.parent, focus: refocus && me.parent ? { id: me.parent } : focus };
    const file = openFileOf(get())!;
    if (blank) save({ ...file, items: blank.items, updatedAt: blank.updatedAt }, { ...next, past: blank.past, future: blank.future });
    else change({ items: edits.remove(list, me.id) }, next, 'silent');
  }
}

/** Remembers what was added lately, and marks the question on screen as one that worked. */
export function added(ids: string[]) {
  set((s) => ({ memory: { ...s.memory, recent: [...ids].reverse().concat(s.memory.recent).slice(0, 5) } }));
  addedHooks.forEach((fn) => fn(ids.length));
}
const addedHooks = new Set<(count: number) => void>();
export const onAdded = (fn: (count: number) => void) => { addedHooks.add(fn); };

/** The input bar: under the selected thought, or root. The selection stays, so several can go in a row. */
export function addThought(raw: string) {
  const text = raw.trim();
  if (!text) return false;
  commitEdit();
  if (get().view === 'sprint') {
    addQuick([text], true);
    return true;
  }
  const list = items();
  const parent = find(list, get().sel) ? get().sel! : 'root';
  const n = spawn(list, parent, text);
  board.current?.bubble(parent);
  change({ items: [...list, n] });
  added([n.id]);
  board.current?.reveal(n);
  return true;
}

// ---------- editing the map ----------
export function removeItem(id: string) {
  const list = items();
  const me = find(list, id);
  if (!me || id === 'root') return;
  if (get().editing) commitEdit();
  const gone = under(list, id);
  // The data changes at once. The board keeps drawing the old thoughts while they shrink away.
  const showing = get().view === 'map' && !calm();
  const dying = showing ? list.filter((n) => gone.has(n.id)) : EMPTY;
  const parent = me.parent && find(list, me.parent) ? me.parent : null;
  change({ items: edits.remove(items(), id) }, { sel: parent, wheel: null, notes: null, focus: { id: parent ?? 'root' }, ghosts: [...get().ghosts, ...dying] });
  if (dying.length) setTimeout(() => set((s) => ({ ghosts: s.ghosts.filter((n) => !gone.has(n.id)) })), 170);
}

export function duplicateItem(id: string) {
  commitEdit();
  const list = items();
  const out = edits.duplicate(list, id);
  if (!out) return;
  const me = find(list, id)!;
  out.copy.forEach((n) => arrivals.set(n.id, { wait: 0, from: { x: me.x, y: me.y } }));
  change({ items: out.items }, { sel: out.copy[0].id, wheel: null, focus: { id: out.copy[0].id } });
  board.current?.reveal(out.copy[0]);
}

export function restyle(id: string, fields: Partial<Pick<Item, 'shape' | 'color'>>, extra: Partial<State> = {}, how: How = 'step') {
  change({ items: edits.patch(items(), id, fields) }, extra, how);
  board.current?.bubble(id);
}

/** Colours tried in the full grid become one undo step for the visit. */
export function tryColor(id: string, color: string) {
  const { wheel } = get();
  if (!wheel) return;
  restyle(id, { color }, { wheel: { ...wheel, picked: true } }, wheel.picked ? 'merge' : 'step');
}

export function setBranch(id: string, key: 'line' | 'dash' | 'fat', value: string) {
  change({ items: edits.setBranch(items(), id, key, value) }, { wheel: null, focus: { id } });
  board.current?.bubble(id);
}

export function connect(from: string, to: string) {
  change({ items: edits.connect(items(), from, to) });
  board.current?.bubble(to);
}

export function cutLink() {
  const { link } = get();
  if (link) change({ items: edits.cutArrow(items(), link.from, link.to) });
}

export const moveItem = (id: string, dx: number, dy: number) => change({ items: edits.move(items(), id, dx, dy) });

export function tidy(id: string) {
  change({ items: arrange(items(), id) }, { wheel: null, focus: { id } });
  if (id === 'root') board.current?.fit();
}

export function tidyAll() {
  change({ items: arrangeAll(items()) }, { wheel: null });
  board.current?.fit();
}

export function addNote(id: string, text: string) {
  const note: Note = { id: newId(), text, at: now() };
  change({ items: edits.patch(items(), id, { notes: [...(find(items(), id)?.notes ?? []), note] }) });
}

export function cutNote(id: string, noteId: string) {
  const left = find(items(), id)?.notes?.filter((n) => n.id !== noteId);
  change({ items: edits.patch(items(), id, { notes: left?.length ? left : undefined }) });
}

// ---------- undo ----------
export function undo() {
  commitEdit();
  const s = get();
  const back = s.past.at(-1);
  if (back) change({ items: back }, { past: s.past.slice(0, -1), future: [...s.future, itemsOf(s)], wheel: null, notes: null, ...goneNow(s, back) }, 'silent');
}

export function redo() {
  commitEdit();
  const s = get();
  const next = s.future.at(-1);
  if (next) change({ items: next }, { future: s.future.slice(0, -1), past: [...s.past, itemsOf(s)], wheel: null, notes: null, ...goneNow(s, next) }, 'silent');
}

// ---------- wheel, comments and messages ----------
export function openWheel(wheel: Wheel) {
  commitEdit();
  set({ wheel, sel: wheel.id, notes: null, link: null, hinted: true });
}
export const setWheel = (mode: WheelMode) => set((s) => (s.wheel ? { wheel: { ...s.wheel, mode } } : {}));
export const closeWheel = () => set((s) => ({ wheel: null, focus: s.wheel?.id ? { id: s.wheel.id } : s.focus }));
export const openNotes = (id: string) => { commitEdit(); set({ notes: id, sel: id, wheel: null }); };
export const closeNotes = () => set((s) => ({ notes: null, focus: s.notes ? { id: s.notes } : s.focus }));

let toasting: ReturnType<typeof setTimeout> | undefined;
/** One short message at a time. undoFor is the map it can undo, so Undo disappears after any other edit. */
export function say(text: string, undoFor?: Item[]) {
  clearTimeout(toasting);
  set({ toast: { text, undoFor } });
  toasting = setTimeout(() => set({ toast: null }), 7000);
}
export const hideToast = () => { clearTimeout(toasting); set({ toast: null }); };

// ---------- sprint ----------
let ticking: ReturnType<typeof setInterval> | undefined;
const leftNow = (endAt: number) => Math.max(0, Math.ceil((endAt - Date.now()) / 1000));

/** Reads the clock from its end time, so it stays right after the tab has slept. */
function tick() {
  const { endAt, left } = get();
  if (endAt === null) { clearInterval(ticking); return; }
  const next = leftNow(endAt);
  if (next !== left) set({ left: next });
  if (next === 0) stopClock(0);
}

function stopClock(left: number) {
  clearInterval(ticking);
  const file = openFileOf(get());
  if (file) save({ ...file, sprint: { ...file.sprint, left } }, { left, endAt: null });
}

function pauseClock() {
  const { endAt } = get();
  if (endAt !== null) stopClock(leftNow(endAt));
}

/** A new length for the sprint. A clock that is running carries on from the new time. */
export function setClock(seconds: number) {
  const s = get();
  const file = openFileOf(s);
  if (file) change({ sprint: { ...file.sprint, left: seconds, total: seconds } }, { left: seconds, ...(s.endAt !== null && { endAt: Date.now() + seconds * 1000 }) });
}

export function addQuick(texts: string[], typed: boolean) {
  const file = openFileOf(get());
  if (!file || !texts.length) return;
  tick(); // a sleeping tab may have missed the end
  const quick = texts.map((text) => ({ id: newId(), text }));
  change({ sprint: { ...openFileOf(get())!.sprint, quick: [...file.sprint.quick, ...quick] } });
  added(quick.map((q) => q.id));
  const s = get();
  if (!typed || s.endAt !== null) return;
  const left = s.left || sprintLength(s);
  set({ left, endAt: Date.now() + left * 1000 });
  clearInterval(ticking);
  ticking = setInterval(tick, 250);
}

export function putSprintOnMap() {
  const file = openFileOf(get());
  if (!file?.sprint.quick.length) return;
  const { quick } = file.sprint, left = sprintLength(get());
  commitEdit();
  clearInterval(ticking);
  const out = edits.sprintToMap(items(), quick);
  change(
    { items: out.items, sprint: { ...file.sprint, quick: [], left } },
    { left, endAt: null, view: 'map', sel: out.hub.id, wheel: null, notes: null },
  );
}
