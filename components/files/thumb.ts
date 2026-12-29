import { mix, tone } from '@/lib/map/colour';
import { box } from '@/lib/map/measure';
import type { Item } from '@/lib/map/types';

/** The file card's picture: the real map, drawn small. */
export function thumb(el: HTMLCanvasElement, items: Item[]) {
  const g = el.getContext('2d')!, W = 640, H = 384;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, W, H);
  g.fillStyle = 'rgba(180, 169, 186, 0.5)';
  for (let x = 16; x < W; x += 32) for (let y = 16; y < H; y += 32) { g.beginPath(); g.arc(x, y, 1.9, 0, 6.2832); g.fill(); }
  const by = new Map(items.map((n) => [n.id, { ...box(items, n), x: n.x, y: n.y }]));
  const b = [...by.values()], low = (f: (n: (typeof b)[0]) => number) => Math.min(...b.map(f)), high = (f: (n: (typeof b)[0]) => number) => Math.max(...b.map(f));
  const x0 = low((n) => n.x - n.w / 2), x1 = high((n) => n.x + n.w / 2), y0 = low((n) => n.y - n.h / 2), y1 = high((n) => n.y + n.h / 2);
  const z = Math.min(1, (W - 72) / (x1 - x0), (H - 72) / (y1 - y0));
  g.translate(W / 2 - ((x0 + x1) / 2) * z, H / 2 - ((y0 + y1) / 2) * z);
  g.scale(z, z);
  g.lineCap = 'round';
  for (const n of items) {
    const a = n.parent && by.get(n.parent), c = by.get(n.id)!;
    if (!a) continue;
    const s = c.x < a.x ? -1 : 1, p = a.x + (s * a.w) / 2, q = c.x - (s * c.w) / 2, m = (p + q) / 2;
    g.strokeStyle = tone(items, n);
    g.lineWidth = (c.d === 1 ? 5 : 3.4) / z / 1.4;
    g.beginPath();
    g.moveTo(p, a.y);
    g.bezierCurveTo(m, a.y, m, c.y, q, c.y);
    g.stroke();
  }
  for (const n of items) {
    const c = by.get(n.id)!, t = tone(items, n), h = c.h * (c.d < 2 ? 1 : 0.8);
    g.fillStyle = c.d < 2 ? t : mix(t, 0.42);
    g.beginPath();
    g.roundRect(c.x - c.w / 2, c.y - h / 2, c.w, h, 10);
    g.fill();
  }
}
