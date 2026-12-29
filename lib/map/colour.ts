import { upward } from './tree';
import type { Item } from './types';

// teal, red, blue, orange, lilac, yellow, sky, pink, lime, violet
export const HUES = ['#69C6B1', '#D86971', '#7795D7', '#E69E62', '#BC8CDB', '#EBCB62', '#6AB1D5', '#E085AE', '#94C255', '#967CDF'];
export const INK = '#292232';
// colour wheel presets: outer ring from the top, then inner ring
export const OUTER = ['#C35544', '#915838', '#E7AC5F', '#E6DC65', '#8BB64E', '#3F6A2F', '#5C8975', '#60A4D0', '#335975', '#2B2B2B', '#5F5F5F', '#CFCFCF'];
export const INNER = ['#D28E88', '#CD9BE1', '#998FDA', '#86A2DB', '#94D6C8', '#B1D384', '#E5DA87', '#DEAA81'];

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (v: number) => Math.round(v).toString(16).padStart(2, '0');

/** A colour mixed with white. k is how much of the colour is kept. */
export const mix = (h: string, k: number) => '#' + rgb(h).map((v) => hex(v * k + 255 * (1 - k))).join('');

/** White or ink, whichever reads better on this colour. */
export function over(h: string) {
  const [r, g, b] = rgb(h).map((v) => {
    const u = v / 255;
    return u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.22 ? INK : '#FFFFFF';
}

function hsl(h: number, s: number, l: number) {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return hex(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return ('#' + f(0) + f(8) + f(4)).toUpperCase();
}

const twelve = Array.from({ length: 12 }, (_, i) => i);
export const GRID = [
  ...twelve.map((i) => hsl(0, 0, 1 - i / 11)),
  ...[0.9, 0.8, 0.68, 0.56, 0.45, 0.34, 0.22].flatMap((l) => twelve.map((i) => hsl(i * 30, l > 0.75 ? 0.75 : 0.62, l))),
];

/** The item's own colour, or the nearest coloured thought above it. A main topic's colour is its own only. */
export function tone(items: readonly Item[], n: Item) {
  for (const p of upward(items, n)) if (p.color && (p.parent || p.free || p === n)) return p.color;
  return n.parent || n.free ? HUES[0] : INK;
}

/** The nearest line, dash or thickness going up the tree. */
export function style<K extends 'line' | 'dash' | 'fat', B>(items: readonly Item[], n: Item, key: K, base: B): NonNullable<Item[K]> | B {
  for (const p of upward(items, n)) if (p[key]) return p[key] as NonNullable<Item[K]>;
  return base;
}
