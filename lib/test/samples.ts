// The prototype's sample maps. For automated tests only; never import this from the app.
import { HUES } from '@/lib/map/colour';
import { arrange } from '@/lib/map/layout';
import type { Item, MapFile } from '@/lib/map/types';

export const ROOFTOP = {
  topic: 'The empty rooftop',
  tree: {
    'Open-air cinema': ['Borrow a projector', 'Blankets, not chairs', 'Popcorn cart'],
    'Rooftop garden': ['Herbs for the café', 'Volunteer Saturdays'],
    'Small concerts': ['Acoustic only', 'Student bands'],
    'Who says yes?': ['Building owner', 'Ask the neighbours'],
  } as Record<string, string[]>,
};

export function sample({ topic, tree } = ROOFTOP): Item[] {
  const items: Item[] = [{ id: 'root', parent: null, text: topic, x: 0, y: 0 }];
  Object.keys(tree).forEach((text, i) => {
    items.push({ id: 'b' + i, parent: 'root', text, side: i % 2 ? -1 : 1, color: HUES[i % 10], x: 0, y: 0 });
    tree[text].forEach((t, j) => items.push({ id: `b${i}_${j}`, parent: 'b' + i, text: t, x: 0, y: 0 }));
  });
  return arrange(items, 'root');
}

export const big = (branches: number, each: number) =>
  sample({ topic: 'Big', tree: Object.fromEntries(Array.from({ length: branches }, (_, i) => ['Branch ' + i, Array.from({ length: each }, (_, j) => `Thought ${i} ${j}`)])) });

export const sampleFile = (items = sample()): MapFile => ({
  id: 'roof', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', items, sprint: { quick: [], left: 180 },
});
