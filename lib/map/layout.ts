import { box, type Box } from './measure';
import { room } from './placement';
import { find, isMain, kids, top, under } from './tree';
import type { Item, Point, Side } from './types';

/** Tidy places for everything under one thought, which itself stays put. */
export function arrange(items: Item[], id: string): Item[] {
  const me = find(items, id);
  if (!me) return items;
  const at = new Map<string, Point>();
  const size = new Map<string, Box & { inner: number; span: number }>();
  const get = (n: Item) => size.get(n.id)!;
  const sum = (list: readonly Item[], gap: number) => list.reduce((s, m) => s + get(m).span, 0) + Math.max(0, list.length - 1) * gap;

  const span = (n: Item) => {
    const k = kids(items, n.id);
    k.forEach(span);
    const b = box(items, n);
    const inner = sum(k, 16);
    size.set(n.id, { ...b, inner, span: Math.max(b.h, inner) });
  };
  const fan = (n: Item, edge: number, y: number, dir: Side, list?: Item[]) => {
    const gap = list ? 40 : 16;
    let from = y - (list ? sum(list, 40) : get(n).inner) / 2;
    (list ?? kids(items, n.id)).forEach((m) => {
      const b = get(m);
      const start = edge + dir * (list ? 92 : 60);
      const my = from + b.span / 2;
      at.set(m.id, { x: start + (dir * b.w) / 2, y: my });
      fan(m, start + dir * b.w, my, dir);
      from += b.span + gap;
    });
  };

  span(me);
  const half = get(me).w / 2;
  if (isMain(me)) ([1, -1] as Side[]).forEach((dir) => fan(me, me.x + dir * half, me.y, dir, kids(items, id).filter((n) => (n.side ?? 1) === dir)));
  else {
    const dir: Side = me.parent && me.x < top(items, me).x ? -1 : 1;
    fan(me, me.x + dir * half, me.y, dir);
  }
  return items.map((n) => (at.has(n.id) ? { ...n, ...at.get(n.id)! } : n));
}

/** Every tree arranged, then moved apart so none overlap. */
export function arrangeAll(items: Item[]): Item[] {
  const tops = items.filter((n) => !n.parent);
  tops.forEach((m) => { items = arrange(items, m.id); });
  const done: Item[] = [];
  tops.forEach((m) => {
    const set = under(items, m.id);
    const group = items.filter((n) => set.has(n.id));
    const dy = done.length ? room([...done, ...group], group) : 0;
    if (dy) items = items.map((n) => (set.has(n.id) ? { ...n, y: n.y + dy } : n));
    done.push(...items.filter((n) => set.has(n.id)));
  });
  return items;
}
