// The model suggests; the app decides. This turns a reply into real thoughts.
import { HUES } from '@/lib/map/colour';
import { arrange } from '@/lib/map/layout';
import { spawn } from '@/lib/map/placement';
import { cut } from '@/lib/map/text';
import { find, isMain } from '@/lib/map/tree';
import { MAX_TEXT, newId, type Item } from '@/lib/map/types';
import type { Organized } from './schema';

const MAX_THOUGHTS = 40;
type Group = { parentId: string | null; name: string; thoughts: string[] };

const tidyText = (t: string | null) => cut((t ?? '').replace(/\s+/g, ' ').trim(), MAX_TEXT);
const fold = (t: string) => t.toLowerCase();

/** Clean groups that point only at things that exist. No name is ever invented here. */
export function settle(reply: Organized, items: Item[]): Group[] {
  const seen = new Set<string>();
  const groups: Group[] = [];
  const branches = items.filter((n) => { const p = find(items, n.parent); return p && isMain(p); });
  for (const g of reply.groups) {
    const thoughts: string[] = [];
    for (const raw of g.thoughts) {
      const t = tidyText(raw);
      if (!t || seen.has(t) || seen.size >= MAX_THOUGHTS) continue;
      seen.add(t);
      thoughts.push(t);
    }
    if (!thoughts.length) continue;
    let parentId = g.parentId && find(items, g.parentId) ? g.parentId : null;
    const name = parentId ? '' : tidyText(g.name);
    if (!parentId && name) parentId = branches.find((n) => fold(n.text) === fold(name))?.id ?? null;
    const twin = groups.find((o) => o.parentId === parentId && (parentId !== null || fold(o.name) === fold(name)));
    if (twin) twin.thoughts.push(...thoughts);
    else groups.push({ parentId, name, thoughts });
  }
  return groups;
}

export const flat = (reply: Organized) => settle({ ...reply, groups: reply.groups.map((g) => ({ ...g, parentId: null })) }, []).flatMap((g) => g.thoughts);

export function addToMap(items: Item[], reply: Organized): { items: Item[]; fresh: Item[]; thoughts: number } {
  const before = items.length;
  let thoughts = 0;
  const put = (parent: string, text: string) => {
    const n = spawn(items, parent, text);
    items = [...items, n];
    return n.id;
  };
  for (const g of settle(reply, items)) {
    thoughts += g.thoughts.length;
    // A branch with one thought becomes the thought itself.
    const parent = g.parentId ?? (g.name && g.thoughts.length > 1 ? put('root', g.name) : 'root');
    g.thoughts.forEach((t) => put(parent, t));
  }
  return { items, fresh: items.slice(before), thoughts };
}

export function newMap(reply: Organized): { items: Item[]; thoughts: number } {
  const items: Item[] = [{ id: 'root', parent: null, text: tidyText(reply.title) || 'New map', x: 0, y: 0 }];
  let i = 0;
  let thoughts = 0;
  const branch = (text: string) => {
    const n: Item = { id: newId(), parent: 'root', text, side: i % 2 ? -1 : 1, color: HUES[i % HUES.length], x: 0, y: 0 };
    i++;
    items.push(n);
    return n.id;
  };
  for (const g of settle(reply, [])) {
    thoughts += g.thoughts.length;
    if (!g.name || g.thoughts.length === 1) g.thoughts.forEach(branch);
    else {
      const hub = branch(g.name);
      g.thoughts.forEach((text) => items.push({ id: newId(), parent: hub, text, x: 0, y: 0 }));
    }
  }
  return { items: arrange(items, 'root'), thoughts };
}
