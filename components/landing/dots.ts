// The landing page's dots. They swirl in a circle, then gather into each shape.
// The numbers are tuned by hand and come straight from the prototype. Do not round them.
import { calm } from '@/lib/board/bridge';

export const SHAPES = ['Map', 'Sprint', 'List', 'Idea', 'Bloom', 'Burst'] as const;
// teal, lime, yellow, red, orange, blue, lilac, sky, pink, violet, green, copper, then ink
const C = ['#69C6B1', '#94C255', '#EBCB62', '#D86971', '#E69E62', '#7795D7', '#BC8CDB', '#6AB1D5', '#E085AE', '#967CDF', '#70B57F', '#D38855', '#292232'];
export const RULES = [6, 4, 3, 2, 8, 0].map((i) => C[i]);
const RGB = C.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const closest = (a: number, b: number, c: number) => {
  let best = 0, far = 1e9;
  RGB.forEach(([x, y, z], i) => { const d = (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2; if (d < far) { far = d; best = i; } });
  return best;
};
const HOLD = 6.6, N = 3400;
// the logo: angle, length, tip size and colour of each arm, in the logo's own 120 unit square
const ARMS = [[-98, 47, 10, 2], [-44, 38, 8, 4], [4, 48, 11, 3], [52, 38, 8, 6], [104, 46, 10, 9], [154, 39, 8, 7], [206, 47, 11, 0]];

type Dot = { u: number; v: number; ph: number; sp: number; k: number; x: number | null; y: number; tx: number; ty: number; c: number; free: boolean };

export class Dots {
  private g: CanvasRenderingContext2D;
  private W = 0;
  private H = 0;
  private at = 0;
  private clock = 0;
  private raf = 0;
  private hub = [0, 0];
  private R = 0;
  private ptr: { x: number; y: number } | null = null;
  private seed = 5;
  private dots: Dot[];
  private ro: ResizeObserver;
  private mq = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private cv: HTMLCanvasElement, private head: string, private onShape: (at: number) => void) {
    this.g = cv.getContext('2d')!;
    const { rnd } = this;
    this.dots = Array.from({ length: N }, () => ({ u: rnd(), v: rnd(), ph: rnd() * 6.3, sp: 0.4 + rnd() * 0.8, k: 0.045 + rnd() * 0.06, x: null, y: 0, tx: 0, ty: 0, c: 0, free: false }));
    this.size();
    this.settle();
    this.ro = new ResizeObserver(() => { this.size(); this.settle(); });
    this.ro.observe(cv);
    this.mq.addEventListener('change', this.run);
    document.addEventListener('visibilitychange', this.run);
    this.run();
  }
  private rnd = () => { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; };

  destroy() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.mq.removeEventListener('change', this.run);
    document.removeEventListener('visibilitychange', this.run);
  }
  /** The headline font arrived, so "3:00" can be drawn in it. */
  redraw() { this.shape(); this.settle(); }
  point(e: { clientX: number; clientY: number } | null) {
    if (!e || calm()) { this.ptr = null; return; }
    const r = this.cv.getBoundingClientRect(), k = this.W / (r.width || this.W);
    this.ptr = { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
  }
  show(at: number, clock = 0.9) {
    this.clock = clock;
    this.at = at;
    this.shape();
    this.onShape(at);
    if (calm()) this.settle();
  }

  private size() {
    const el = this.cv, d = Math.min(2, window.devicePixelRatio || 1);
    this.W = el.clientWidth || 1440;
    this.H = el.clientHeight || 900;
    el.width = this.W * d;
    el.height = this.H * d;
    this.g.setTransform(d, 0, 0, d, 0, 0);
    this.shape();
  }

  private shape() {
    const { W, H } = this, at = SHAPES[this.at], wide = W >= 900, full = wide ? Math.min(W * 0.5, H * 0.92) : W * 0.9;
    const w = full * (({ Idea: 1.12, Bloom: 1.2, Burst: 1.18 } as Record<string, number>)[at] || 0.88), h = w * 0.72;
    const mx = wide ? W * 0.97 - full / 2 : W / 2, my = wide ? H * 0.53 : Math.max(76 + full * 0.36, H * 0.255), ox = mx - w / 2, oy = my - h / 2;
    this.hub = [mx, my];
    this.R = wide ? Math.min(full * 0.56, H * 0.45) : Math.min(W * 0.47, H * 0.2);
    const c = document.createElement('canvas');
    c.width = 500;
    c.height = 360;
    const q = c.getContext('2d', { willReadFrequently: true })!;
    const box = (x: number, y: number, bw: number, bh: number, k: number) => { q.fillStyle = C[k]; q.beginPath(); q.roundRect(x - bw / 2, y - bh / 2, bw, bh, 10); q.fill(); };
    const disc = (x: number, y: number, m: number, k: number) => { q.fillStyle = C[k]; q.beginPath(); q.arc(x, y, m, 0, 6.3); q.fill(); };
    const line = (k: number, lw: number, ...p: number[]) => {
      q.strokeStyle = C[k];
      q.lineWidth = lw;
      q.beginPath();
      q.moveTo(p[0], p[1]);
      if (p.length === 8) q.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]);
      else q.lineTo(p[2], p[3]);
      q.stroke();
    };
    q.lineCap = 'round';
    if (at === 'Map') {
      [[380, 92, 1, 3, 8], [380, 268, 1, 4, 2], [120, 92, -1, 0, 1], [120, 268, -1, 5, 7]].forEach(([x, y, s, k, k2]) => {
        const wire = (a: number, b: number, c1: number, d1: number) => { const m = (a + c1) / 2; line(k, 5, a, b, m, b, m, d1, c1, d1); };
        wire(250 + s * 58, 180, x - s * 40, y);
        [-46, 46].forEach((d) => { wire(x + s * 40, y, x + s * 78, y + d); box(x + s * 96, y + d, 34, 22, k2); });
        box(x, y, 80, 38, k);
      });
      box(250, 180, 128, 66, 6);
    } else if (at === 'Sprint') {
      const grad = q.createLinearGradient(20, 0, 480, 0);
      [2, 4, 3, 8, 6].forEach((k, i) => grad.addColorStop(i / 4, C[k]));
      q.fillStyle = grad;
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.font = '800 200px ' + this.head;
      const tw = q.measureText('3:00').width;
      q.font = '800 ' + Math.min(260, (200 * 470) / tw) + 'px ' + this.head;
      q.fillText('3:00', 250, 190);
    } else if (at === 'List') {
      [[0, 300, 3], [1, 220, 4], [1, 260, 4], [0, 250, 5], [1, 290, 7], [1, 180, 7]].forEach(([d, len, k], i) => { const y = 36 + i * 58, x = 40 + d * 52; box(x + 12, y, 24, 24, d ? k : 6); box(x + 46 + len / 2, y, len, d ? 18 : 26, k); });
    } else if (at === 'Idea') {
      for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI, k = [0, 10, 1, 4, 3, 8, 6, 9, 5][i]; line(k, 13, 250 + Math.cos(a) * 124, 150 + Math.sin(a) * 124, 250 + Math.cos(a) * 146, 150 + Math.sin(a) * 146); }
      disc(250, 150, 92, 2);
      q.fillStyle = C[2];
      q.beginPath(); q.moveTo(178, 206); q.lineTo(322, 206); q.lineTo(288, 268); q.lineTo(212, 268); q.fill();
      line(4, 11, 226, 262, 226, 176); line(4, 11, 274, 262, 274, 176); line(4, 11, 226, 176, 250, 200); line(4, 11, 250, 200, 274, 176);
      box(250, 285, 82, 16, 5); box(250, 307, 82, 16, 7); box(250, 330, 50, 18, 0);
    } else if (at === 'Bloom') {
      [2, 4, 11, 3, 8, 6, 9, 5, 7, 0, 10, 1].forEach((k, i) => { q.save(); q.translate(250, 180); q.rotate((i / 12) * Math.PI * 2); q.fillStyle = C[k]; q.beginPath(); q.ellipse(0, -112, 24, 58, 0, 0, 6.3); q.fill(); q.restore(); });
      disc(250, 180, 38, 12);
    } else {
      const arms = ARMS.map(([a, len, m, k]) => [250 + Math.cos((a * Math.PI) / 180) * len * 2.9, 180 + Math.sin((a * Math.PI) / 180) * len * 2.9, m * 2.9, k]);
      arms.forEach(([x, y, , k]) => line(k, 21, 250, 180, x, y));
      arms.forEach(([x, y, m, k]) => disc(x, y, m, k));
      disc(250, 180, 44, 12);
    }
    const px = q.getImageData(0, 0, 500, 360).data, pts: number[][] = [];
    for (let y = 0; y < 360; y += 3) for (let x = 0; x < 500; x += 3) { const i = (y * 500 + x) * 4; if (px[i + 3] > 150) pts.push([ox + (x / 500) * w, oy + (y / 360) * h, closest(px[i], px[i + 1], px[i + 2])]); }
    for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
    this.dots.forEach((d, i) => {
      const t = i < N * 0.94 ? pts[i % pts.length] : null;
      d.free = !t || i >= pts.length * 1.4;
      if (t && !d.free) { const j = i >= pts.length ? 2 : 0; d.tx = t[0] + (this.rnd() - 0.5) * j; d.ty = t[1] + (this.rnd() - 0.5) * j; d.c = t[2]; } else d.c = i % 12;
    });
  }

  /** A small living movement for each finished shape. */
  private pose(d: Dot, t: number) {
    const [mx, my] = this.hub, at = SHAPES[this.at];
    let x = d.tx, y = d.ty;
    if (at === 'Bloom') { const a = t * 0.16, dx = x - mx, dy = y - my; x = mx + dx * Math.cos(a) - dy * Math.sin(a); y = my + dx * Math.sin(a) + dy * Math.cos(a); }
    if (at === 'Idea' || at === 'Burst') { const z = 1 + (at === 'Idea' ? Math.sin(t * 2.2) * 0.022 : Math.sin(t * 2.4 + Math.atan2(y - my, x - mx) * 3) * 0.04); x = mx + (x - mx) * z; y = my + (y - my) * z; }
    return [x + Math.sin(t * d.sp * 2 + d.ph) * 0.7, y + Math.cos(t * d.sp * 2 + d.ph) * 0.7];
  }

  private run = () => {
    cancelAnimationFrame(this.raf);
    if (calm()) { this.ptr = null; this.settle(); return; }
    if (document.hidden) return;
    let last = 0;
    const loop = (ms: number) => {
      const dt = Math.min(0.05, last ? (ms - last) / 1000 : 0.016);
      last = ms;
      this.clock += dt;
      if (this.clock > HOLD) this.show((this.at + 1) % SHAPES.length, 0);
      this.draw(ms / 1000, false);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  };
  private settle() { this.clock = Math.max(this.clock, 1.7); this.draw(2, true); }

  private draw(t: number, snap: boolean) {
    const { g, W, H, ptr, R } = this, loose = this.clock < 1.5 && !snap, [mx, my] = this.hub;
    g.clearRect(0, 0, W, H);
    this.dots.forEach((d) => {
      let x: number, y: number;
      if (d.free || loose) {
        // let go, the dots fill a slowly turning circle; the ones a shape doesn't need orbit its edge
        const ring = d.free && !(loose && d.u < 0.55), m = R * (ring ? 1 + (d.v - 0.5) * 0.13 : Math.sqrt(d.u) * 0.97) + Math.sin(t * d.sp + d.ph) * 5, a = d.v * 6.2832 * (ring ? 7 : 1) + d.u * 6.2832 * (ring ? 1 : 0) + t * (ring ? 0.07 : 0.34 - 0.2 * d.u);
        x = mx + Math.cos(a) * m;
        y = my + Math.sin(a) * m;
      } else [x, y] = this.pose(d, t);
      if (ptr) { const dx = x - ptr.x, dy = y - ptr.y, m = Math.hypot(dx, dy); if (m < 100) { const push = (1 - m / 100) * 74; x += (dx / (m || 1)) * push; y += (dy / (m || 1)) * push; } }
      if (d.x === null || snap) { d.x = x; d.y = y; } else { d.x += (x - d.x) * d.k; d.y += (y - d.y) * d.k; }
    });
    const size = W < 900 ? 1.15 : 1.75;
    [false, true].forEach((free) => {
      g.globalAlpha = free ? 0.6 : 1;
      C.forEach((hex, k) => {
        g.fillStyle = hex;
        g.beginPath();
        this.dots.forEach((d) => { if (d.c !== k || d.free !== free) return; const m = size * (0.85 + d.v * 0.35); g.moveTo(d.x! + m, d.y); g.arc(d.x!, d.y, m, 0, 6.2832); });
        g.fill();
      });
    });
    g.globalAlpha = 1;
  }
}
