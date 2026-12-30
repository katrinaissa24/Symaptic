import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as app from '@/lib/store/files';
import { sample } from '@/lib/test/samples';
import { find } from '@/lib/map/tree';

const kept = new Map<string, string>();
let full = false;
// Object.keys has to list the entries, as it does for the real local storage.
vi.stubGlobal('localStorage', new Proxy({}, {
  ownKeys: () => [...kept.keys()],
  getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
  get: (_, name) => ({
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => { if (full) throw new Error('full'); kept.set(k, v); },
    removeItem: (k: string) => kept.delete(k),
  })[name as 'getItem'],
}));
const reload = async () => { app.useApp.setState({ files: [], loaded: false, openId: null }); await app.loadFiles(); };

const get = app.useApp.getState;
let id = '';
beforeEach(async () => {
  vi.useFakeTimers({ now: new Date('2026-12-30T10:00:00Z') });
  await app.loadFiles();
  id = app.createFile(sample());
  app.openFile(id, 'map');
});
afterEach(() => { app.leaveFile(id); vi.useRealTimers(); app.useApp.setState({ files: [] }); kept.clear(); full = false; });

describe('undo', () => {
  const steps: Record<string, () => void> = {
    add: () => { app.addThought('New'); },
    remove: () => app.removeItem('b0'),
    duplicate: () => app.duplicateItem('b0'),
    move: () => app.moveItem('b0', 10, 10),
    'move all': () => app.moveItem('root', 10, 10),
    shape: () => app.restyle('b0', { shape: 'Pill' }),
    branch: () => app.setBranch('b0', 'dash', 'Dotted'),
    arrow: () => app.connect('b0', 'b1'),
    tidy: () => { app.moveItem('b0', 80, 80); app.useApp.setState({ past: [] }); app.tidy('root'); },
    'tidy all': () => { app.moveItem('b0', 80, 80); app.useApp.setState({ past: [] }); app.tidyAll(); },
    comment: () => app.addNote('b0', 'hm'),
    rename: () => { app.rename('b0'); app.setDraft('Other'); app.commitEdit(); },
    'create and type': () => { app.begin('b0'); app.setDraft('Typed'); app.commitEdit(); },
    sprint: () => { app.addQuick(['a', 'b'], false); app.putSprintOnMap(); },
  };
  for (const [name, run] of Object.entries(steps)) it(`${name} is one step, there and back`, () => {
    run();
    const after = app.items();
    expect(get().past).toHaveLength(1);
    const before = get().past[0];
    expect(before).not.toEqual(after);
    app.undo();
    expect(app.items()).toEqual(before);
    app.redo();
    expect(app.items()).toEqual(after);
  });

  it('keeps 50 steps, and a new change clears redo', () => {
    for (let i = 0; i < 60; i++) app.moveItem('b0', 1, 0);
    expect(get().past).toHaveLength(50);
    app.undo();
    app.moveItem('b0', 1, 0);
    expect(get().future).toEqual([]);
  });
  it('makes one step of a visit to the colour grid', () => {
    app.openWheel({ id: 'b0', mode: 'grid', x: 0, y: 0, spot: { x: 0, y: 0 } });
    ['#111111', '#222222', '#333333'].forEach((c) => app.tryColor('b0', c));
    expect(get().past).toHaveLength(1);
    app.undo();
    expect(find(app.items(), 'b0')!.color).toBe('#69C6B1');
  });
  it('a blank thought leaves no trace, not even in redo', () => {
    app.moveItem('b0', 1, 0);
    app.undo();
    const before = app.items();
    app.begin('b0');
    app.commitEdit();
    expect(app.items()).toBe(before);
    expect(get().future).toHaveLength(1);
    expect(get().past).toHaveLength(0);
  });
  it('a second edit during a deletion is kept', () => {
    app.useApp.setState({ view: 'map' });
    app.removeItem('b0');
    app.addThought('Meanwhile');
    vi.advanceTimersByTime(400);
    expect(find(app.items(), 'b0')).toBeUndefined();
    expect(app.items().at(-1)!.text).toBe('Meanwhile');
    expect(get().ghosts).toEqual([]);
  });
  it('the message undoes only the change it is about', () => {
    app.moveItem('b0', 5, 0);
    app.say('Added', app.items());
    expect(get().toast!.undoFor).toBe(app.items());
    app.moveItem('b0', 5, 0);
    expect(get().toast!.undoFor).not.toBe(app.items());
  });
});

describe('files', () => {
  it('drops an untouched new map, and keeps typed words when leaving', () => {
    const blank = app.startNewMap();
    app.openFile(blank, 'map');
    expect(get().editing).toBe('root');
    app.leaveFile(blank);
    expect(get().files.some((f) => f.id === blank)).toBe(false);
    const named = app.startNewMap();
    app.openFile(named, 'map');
    app.setDraft('Holiday');
    app.leaveFile(named);
    expect(get().files.find((f) => f.id === named)!.items[0].text).toBe('Holiday');
  });
  it('opening does not change the date, editing does and moves it first', () => {
    const other = app.createFile(sample());
    vi.advanceTimersByTime(5000);
    app.openFile(other, 'map');
    app.leaveFile(other);
    expect(get().files.find((f) => f.id === other)!.updatedAt).toBe('2026-12-30T10:00:00.000Z');
    app.openFile(id, 'map');
    app.moveItem('b0', 1, 1);
    app.leaveFile(id);
    expect(get().files[0].id).toBe(id);
  });
  it('refuses an unknown file', () => expect(app.openFile('nope', 'map')).toBe(false));
  it('comes back the same after a reload', async () => {
    app.addNote('b0', 'سؤال');
    app.addQuick(['a'], false);
    const before = get().files;
    await reload();
    expect(get().files).toEqual(before);
  });
  it('keeps what is being typed when the page closes, but no blank thoughts', async () => {
    app.begin('b0');
    app.setDraft('Half typed');
    app.settleWork();
    app.begin('b0'); // the browser stops here, with no warning
    await reload();
    expect(get().files[0].items.at(-1)!.text).toBe('Half typed');
    expect(get().files[0].items.every((n) => n.text)).toBe(true);
  });
  it('forgets untouched maps, and skips broken entries without deleting them', async () => {
    const blank = app.startNewMap();
    kept.set('symaptic.map.bad', '{oops');
    kept.set('symaptic.map.odd', '{"id":"odd"}');
    await reload();
    expect(get().files.map((f) => f.id)).toEqual([id]);
    expect(kept.has('symaptic.map.' + blank)).toBe(false);
    expect(kept.has('symaptic.map.bad') && kept.has('symaptic.map.odd')).toBe(true);
  });
  it('asks before a reload only when the browser could not save', async () => {
    app.moveItem('b0', 1, 1);
    await Promise.resolve();
    expect(app.hasUnsaved(get())).toBe(false);
    full = true;
    app.moveItem('b0', 1, 1);
    await vi.advanceTimersByTimeAsync(0);
    expect(app.hasUnsaved(get())).toBe(true);
    full = false;
    app.moveItem('b0', 1, 1);
    await vi.advanceTimersByTimeAsync(0);
    expect(app.hasUnsaved(get())).toBe(false);
  });
});

describe('sprint clock', () => {
  beforeEach(() => app.setView('sprint'));
  it('starts with a typed thought, not a spoken one', () => {
    app.addQuick(['spoken'], false);
    vi.advanceTimersByTime(5000);
    expect(get().left).toBe(180);
    app.addThought('typed');
    vi.advanceTimersByTime(12_000);
    expect(get().left).toBe(168);
  });
  it('runs in other views, and is right after the tab sleeps', () => {
    app.addThought('a');
    app.setView('map');
    vi.setSystemTime(Date.now() + 100_000);
    vi.advanceTimersByTime(250);
    expect(get().left).toBe(80);
  });
  it('stops at zero, and the next thought starts again and keeps the chips', () => {
    app.addThought('a');
    vi.advanceTimersByTime(181_000);
    expect(get()).toMatchObject({ left: 0, endAt: null });
    app.addThought('b');
    expect(get().left).toBe(180);
    expect(app.quickOf(get())).toHaveLength(2);
  });
  it('pauses when the file is left, and the next thought resumes it', () => {
    app.addThought('a');
    vi.advanceTimersByTime(30_000);
    app.leaveFile(id);
    vi.advanceTimersByTime(60_000);
    app.openFile(id, 'sprint');
    expect(get()).toMatchObject({ left: 150, endAt: null });
    app.addThought('b');
    vi.advanceTimersByTime(10_000);
    expect(get().left).toBe(140);
  });
  it('takes a new length, running or not, and keeps it for later rounds', async () => {
    app.setClock(300);
    expect(get()).toMatchObject({ left: 300, endAt: null });
    app.addThought('a');
    vi.advanceTimersByTime(10_000);
    expect(get().left).toBe(290);
    app.setClock(60);
    vi.advanceTimersByTime(10_000);
    expect(get().left).toBe(50);
    vi.advanceTimersByTime(51_000);
    expect(get()).toMatchObject({ left: 0, endAt: null });
    app.addThought('b');
    expect(get().left).toBe(60);
    app.putSprintOnMap();
    expect(get()).toMatchObject({ left: 60, endAt: null });
    app.leaveFile(id);
    await reload();
    app.openFile(id, 'sprint');
    expect(get().left).toBe(60);
  });
});
