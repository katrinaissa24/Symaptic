import { HUES } from './colour';
import { box } from './measure';
import { find, isMain, kids, top } from './tree';
import { newId, type Item, type Point, type Side } from './types';

/** Nearest free height for a group of new boxes, so nothing already on the board has to move. */
export function room(items: readonly Item[], group: readonly Item[], base = 0) {
  const gap = 14;
  const ids = new Set(group.map((n) => n.id));
  const old = items.filter((n) => !ids.has(n.id));
  const all = [...old, ...group];
  const place = (n: Item) => ({ ...box(all, n), x: n.x, y: n.y });
  const busy = old.map(place);
  const mine = group.map(place);
  for (let i = 0; i < 4000; i++) {
    const dy = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 14 + base;
    if (mine.every((a) => busy.every((b) => Math.abs(a.x - b.x) > (a.w + b.w) / 2 + gap || Math.abs(a.y + dy - b.y) > (a.h + b.h) / 2 + gap))) return dy;
  }
  return 0;
}

export function sideFor(items: readonly Item[], id = 'root'): Side {
  const load = (s: Side) => kids(items, id).filter((n) => n.side === s).length;
  return load(1) <= load(-1) ? 1 : -1;
}

export function colorFor(items: readonly Item[]) {
  const used = HUES.map((h) => items.filter((n) => n.color === h).length);
  return HUES[used.indexOf(Math.min(...used))];
}

/** A new thought under a parent, in a free place. Nothing else moves. */
export function spawn(items: readonly Item[], parentId: string, text: string, spot?: Point | null, side?: Side): Item {
  const p = find(items, parentId)!;
  const n: Item = { id: newId(), parent: parentId, text, x: 0, y: 0 };
  const main = isMain(p);
  if (main) {
    n.side = spot ? (spot.x >= p.x ? 1 : -1) : (side ?? sideFor(items, p.id));
    n.color = colorFor(items);
  }
  if (spot) return { ...n, ...spot };
  const dir = main ? n.side! : p.free || p.x >= top(items, p).x ? 1 : -1;
  const a = box(items, p);
  const b = box([...items, n], n);
  const low = kids(items, parentId).filter((m) => (m.x - p.x) * dir > 0).sort((m, q) => q.y - m.y)[0];
  n.x = p.x + dir * (a.w / 2 + (main ? 92 : 60) + b.w / 2);
  n.y = low ? low.y + box(items, low).h / 2 + b.h / 2 + 16 : p.y;
  n.y += room(items, [n]);
  return n;
}
