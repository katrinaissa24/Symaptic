import type { Item } from './types';

type Index = { byId: Map<string, Item>; kids: Map<string, Item[]> };
const NONE: Item[] = [];
const cache = new WeakMap<readonly Item[], Index>();

/** One lookup by id and one by parent, built once per list. Lists are never changed in place. */
export function index(items: readonly Item[]): Index {
  let hit = cache.get(items);
  if (!hit) {
    hit = { byId: new Map(), kids: new Map() };
    for (const n of items) {
      hit.byId.set(n.id, n);
      if (n.parent) {
        const list = hit.kids.get(n.parent);
        if (list) list.push(n);
        else hit.kids.set(n.parent, [n]);
      }
    }
    cache.set(items, hit);
  }
  return hit;
}

export const find = (items: readonly Item[], id: string | null | undefined) => (id ? index(items).byId.get(id) : undefined);
export const kids = (items: readonly Item[], id: string) => index(items).kids.get(id) ?? NONE;

/** The item itself, then its parent, and so on up. */
export function* upward(items: readonly Item[], n: Item) {
  for (let p: Item | undefined = n; p; p = find(items, p.parent)) yield p;
}

export function top(items: readonly Item[], n: Item): Item {
  let last = n;
  for (const p of upward(items, n)) last = p;
  return last;
}

/** 0 is a main topic. A loose thought counts as 1. */
export function depth(items: readonly Item[], n: Item): number {
  let d = 0;
  let last = n;
  for (const p of upward(items, n)) {
    if (p.parent) d++;
    last = p;
  }
  return d + (last.free ? 1 : 0);
}

/** The ids of an item and everything under it. */
export function under(items: readonly Item[], id: string): Set<string> {
  const out = new Set([id]);
  for (const at of out) for (const k of kids(items, at)) out.add(k.id);
  return out;
}

export const isMain = (n: Item) => !n.parent && !n.free;

/** Tree order, as List shows it. */
export function outlineOrder(items: readonly Item[]): Item[] {
  const out: Item[] = [];
  const walk = (n: Item) => {
    out.push(n);
    kids(items, n.id).forEach(walk);
  };
  items.filter((n) => !n.parent).forEach(walk);
  return out;
}
