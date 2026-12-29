import { style, tone } from '@/lib/map/colour';
import { box, type Box, type Editing } from '@/lib/map/measure';
import { find, isMain, top } from '@/lib/map/tree';
import type { Dash, Fat, Item, Line } from '@/lib/map/types';

export type Node = { item: Item; box: Box; tone: string; line: Line; dash: Dash; fat: Fat | 'Normal'; main: string | null; ghost: boolean };
export type Scene = { items: Item[]; nodes: Node[]; byId: Map<string, Node>; editing: Editing };

/** Everything the board needs to draw, worked out once per data change rather than once per frame. */
export function makeScene(items: Item[], ghosts: Item[], editing: Editing, fonts = 0): Scene {
  void fonts; // a new font version means new sizes, so callers pass it to ask for a fresh scene
  const alive = new Set(items.map((n) => n.id));
  const dying = ghosts.filter((n) => !alive.has(n.id));
  const all = dying.length ? [...items, ...dying] : items;
  const nodes = all.map((item, i): Node => {
    const root = top(all, item);
    return {
      item, box: box(all, item, editing), tone: tone(all, item), ghost: i >= items.length, main: isMain(root) ? root.id : null,
      line: style(all, item, 'line', 'Curved'), dash: style(all, item, 'dash', 'Solid'), fat: style(all, item, 'fat', 'Normal'),
    };
  });
  return { items, nodes, byId: new Map(nodes.map((n) => [n.item.id, n])), editing };
}

/** Which sides of the selected thought get a +. A loose thought has one, on the right. */
export function handleSides(items: Item[], id: string | null): (1 | -1)[] {
  const n = find(items, id);
  if (!n) return [];
  if (isMain(n)) return [1, -1];
  return [n.free || n.x >= top(items, n).x ? 1 : -1];
}

