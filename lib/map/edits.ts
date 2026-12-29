// What each edit does to the list of items. Nothing here knows about the screen.
import { colorFor, room, spawn } from './placement';
import { arrange } from './layout';
import { find, isMain, top, under } from './tree';
import { newId, type Item, type Point, type Quick } from './types';

/** Set fields on one item. An undefined value takes the field away. */
export function patch(items: Item[], id: string, fields: Partial<Item>): Item[] {
  return items.map((n) => {
    if (n.id !== id) return n;
    const next = { ...n, ...fields };
    (Object.keys(fields) as (keyof Item)[]).forEach((k) => { if (next[k] === undefined) delete next[k]; });
    return next;
  });
}

export function remove(items: Item[], id: string): Item[] {
  if (id === 'root' || !find(items, id)) return items;
  const gone = under(items, id);
  return items.filter((n) => !gone.has(n.id)).map((n) => {
    if (!n.to?.some((t) => gone.has(t))) return n;
    const to = n.to.filter((t) => !gone.has(t));
    const next = { ...n, to };
    if (!to.length) delete (next as Partial<Item>).to;
    return next;
  });
}

export function duplicate(items: Item[], id: string): { items: Item[]; copy: Item[] } | null {
  if (id === 'root' || !find(items, id)) return null;
  const set = under(items, id);
  const names = new Map([...set].map((g) => [g, newId()]));
  const copy = items.filter((n) => set.has(n.id)).map((n) => {
    const next: Item = { ...n, id: names.get(n.id)!, parent: (n.parent && names.get(n.parent)) || n.parent, y: n.y + 1 };
    const to = (n.to ?? []).map((t) => names.get(t)).filter((t) => t !== undefined);
    delete next.notes;
    if (to.length) next.to = to;
    else delete next.to;
    return next;
  });
  const ys = copy.map((n) => n.y);
  const dy = room(items, copy, Math.max(...ys) - Math.min(...ys) + 60);
  copy.forEach((n) => { n.y += dy; });
  return { items: [...items, ...copy], copy };
}

/** A loose thought joins the map. Two thoughts that already belong somewhere get an arrow, or lose it. */
export function connect(items: Item[], from: string, to: string): Item[] {
  const a = find(items, from);
  const b = find(items, to);
  if (!a || !b || from === to) return items;
  if (b.free && !b.parent && top(items, a).id !== to) return patch(items, to, { parent: from, free: undefined, side: b.x >= a.x ? 1 : -1 });
  return a.to?.includes(to) ? cutArrow(items, from, to) : patch(items, from, { to: [...(a.to ?? []), to] });
}

export function cutArrow(items: Item[], from: string, to: string): Item[] {
  const left = find(items, from)?.to?.filter((t) => t !== to);
  return patch(items, from, { to: left?.length ? left : undefined });
}

/** A line style goes on this item and is cleared from everything below it. */
export function setBranch(items: Item[], id: string, key: 'line' | 'dash' | 'fat', value: string): Item[] {
  const set = under(items, id);
  return items.map((n) => {
    if (n.id === id) return { ...n, [key]: value };
    if (!set.has(n.id) || !n[key]) return n;
    const next = { ...n };
    delete next[key];
    return next;
  });
}

/** Moves one thought. A main topic takes its whole tree along. */
export function move(items: Item[], id: string, dx: number, dy: number): Item[] {
  const me = find(items, id);
  if (!me) return items;
  const set = isMain(me) ? under(items, id) : new Set([id]);
  return items.map((n) => (set.has(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n));
}

export function plant(items: Item[], kind: 'Main topic' | 'Thought' | 'Text', spot: Point): Item {
  const n: Item = { id: newId(), parent: null, text: '', ...spot };
  if (kind !== 'Main topic') {
    n.free = true;
    n.color = colorFor(items);
  }
  if (kind === 'Text') n.shape = 'Text only';
  return n;
}

/** One new branch holding every sprint chip, placed where nothing else has to move. */
export function sprintToMap(items: Item[], quick: Quick[]): { items: Item[]; hub: Item } {
  const hub = spawn(items, 'root', 'From the sprint');
  const ids = new Set([hub.id]);
  const chips = quick.map((q): Item => ({ id: newId(), parent: hub.id, text: q.text, x: 0, y: 0 }));
  chips.forEach((n) => ids.add(n.id));
  const all = arrange([...items, hub, ...chips], hub.id);
  const dy = room(items, all.filter((n) => ids.has(n.id)));
  return { items: all.map((n) => (ids.has(n.id) ? { ...n, y: n.y + dy } : n)), hub };
}
