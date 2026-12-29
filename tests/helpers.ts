import { expect } from 'vitest';
import { box } from '@/lib/map/measure';
import { upward } from '@/lib/map/tree';
import type { Item } from '@/lib/map/types';

export function overlaps(items: Item[]) {
  const b = items.map((n) => ({ ...box(items, n), x: n.x, y: n.y, id: n.id }));
  const out: string[] = [];
  b.forEach((p, i) => b.slice(i + 1).forEach((q) => { if (Math.abs(p.x - q.x) < (p.w + q.w) / 2 && Math.abs(p.y - q.y) < (p.h + q.h) / 2) out.push(p.id + '/' + q.id); }));
  return out;
}
export function sound(items: Item[]) {
  const ids = new Set(items.map((n) => n.id));
  expect(ids.size).toBe(items.length);
  expect(items.filter((n) => n.id === 'root')).toHaveLength(1);
  for (const n of items) {
    if (n.parent) expect(ids.has(n.parent)).toBe(true);
    for (const t of n.to ?? []) { expect(ids.has(t)).toBe(true); expect(t).not.toBe(n.id); }
    let steps = 0;
    for (const p of upward(items, n)) { void p; if (++steps > items.length) throw new Error('loop at ' + n.id); }
  }
}
