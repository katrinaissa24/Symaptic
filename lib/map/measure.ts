import { depth } from './tree';
import type { Item, Shape } from './types';

export type Editing = { id: string; draft: string } | null;
export type Box = { size: number; weight: number; max: number; pad: number; tall: number; d: number; shape: Shape; w: number; h: number };

let ctx: CanvasRenderingContext2D | null = null;
let family = 'sans-serif';
const widths = new Map<string, number>();
const sizes = new Map<string, { w: number; rows: number }>();

/** next/font renames families, so the real names come from the page's own CSS variable. */
export function setMeasuringFont(name: string) {
  family = name;
  widths.clear();
  sizes.clear();
}

function width(text: string, size: number, weight: number) {
  const key = weight + ' ' + size + ' ' + text;
  let w = widths.get(key);
  if (w === undefined) {
    if (typeof document === 'undefined') w = text.length * size * 0.54; // tests without a browser
    else {
      ctx ??= document.createElement('canvas').getContext('2d')!;
      ctx.font = `${weight} ${size}px ${family}`;
      w = ctx.measureText(text).width;
    }
    if (widths.size > 20000) widths.clear();
    widths.set(key, w);
  }
  return w;
}

export function measure(text: string, size: number, weight: number, max: number, pad: number) {
  const key = [size, weight, max, pad, text].join('|');
  const hit = sizes.get(key);
  if (hit) return hit;
  const inner = max - pad * 2;
  const space = width(' ', size, weight);
  let widest = 0;
  let line = 0;
  let rows = 1;
  text.split(/\s+/).forEach((word) => {
    let w = width(word, size, weight);
    if (line && line + space + w > inner - 4) {
      rows++;
      line = 0;
    }
    if (w > inner) {
      // One word wider than the box, such as a web address, breaks across lines.
      rows += Math.ceil(w / (inner - 4)) - 1;
      widest = inner;
      w %= inner - 4;
    }
    line += (line ? space : 0) + w;
    widest = Math.max(widest, line);
  });
  const out = { w: Math.ceil(Math.min(Math.max(widest, 20), inner) + pad * 2 + 6), rows };
  if (sizes.size > 5000) sizes.clear();
  sizes.set(key, out);
  return out;
}

export function box(items: readonly Item[], n: Item, editing: Editing = null): Box {
  const d = depth(items, n);
  const k =
    d === 0 ? { size: 20, weight: 600, max: 270, pad: 24, tall: 32 }
    : d === 1 ? { size: 16, weight: 600, max: 240, pad: 18, tall: 22 }
    : { size: 15, weight: 500, max: 240, pad: 14, tall: 18 };
  const typing = editing?.id === n.id;
  const m = measure((typing ? editing.draft : n.text) || 'New thought', k.size, k.weight, typing ? 340 : k.max, k.pad);
  const shape = n.shape ?? 'Rounded';
  const fat = shape === 'Diamond' ? [1.5, 1.75] : shape === 'Ellipse' ? [1.25, 1.4] : shape === 'Hexagon' ? [1.16, 1.15] : [1, 1];
  return { ...k, d, shape, w: Math.round(m.w * fat[0]), h: Math.round(((typing ? 1 : m.rows) * k.size * 1.3 + k.tall) * fat[1]) };
}
