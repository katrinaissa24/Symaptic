// Springs, view, lines, painting and hit tests. All motion lives here, outside React.
// The numbers are tuned by hand and come straight from the prototype. Do not round them.
import { INK } from '@/lib/map/colour';
import type { Line, Point, Side } from '@/lib/map/types';
import { arrivals, calm, type BoardHandle } from './bridge';
import type { Node, Scene } from './scene';

type Live = { x: number; y: number; vx: number; vy: number; s: number; vs: number; wait: number; w: number; h: number; css: string };
type Body = { x: number; y: number; w: number; h: number; s: number };
type Bend = { o: number[]; mx: number; my: number; vx: number; vy: number };
type Pair = [number, number];
type Curve = [Pair, Pair, Pair, Pair];
type Route = { p: Pair; q: Pair; dx: number; dy: number; far: number; lx: number; ly: number };
type View = { x: number; y: number; z: number };
type Grab = { type: 'pan' } | { type: 'node'; id: string; all: boolean } | { type: 'link'; id: string };
type Drag = Grab & { sx: number; sy: number; dx: number; dy: number; moved: boolean; gx: number; gy: number; x: number; y: number; over: string | null };

export type Hands = {
  select(id: string | null): void;
  pickArrow(link: { from: string; to: string } | null): void;
  dropNode(id: string, dx: number, dy: number): void;
  dropLink(from: string, over: string | null, spot: Point): void;
  hold(id: string, at: Point): void;
};
type Shown = { scene: Scene; sel: string | null; link: { from: string; to: string } | null; sides: Side[] };

const start = (x: number, y: number): Live => ({ x, y, vx: 0, vy: 0, s: 0, vs: 0, wait: 0, w: 0, h: 0, css: '' });
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const TAU = 6.2832;

export class BoardEngine implements BoardHandle {
  W = 1440;
  H = 900;
  goal: View = { x: 0, y: 0, z: 1 };
  private view: View = { x: 0, y: 0, z: 1 };
  private live = new Map<string, Live>();
  private lines = new Map<string, Bend>();
  private els = new Map<string, HTMLElement>();
  private plus: (HTMLElement | null)[] = [];
  private linkEl: HTMLElement | null = null;
  private linkMid: Pair | null = null;
  private arrows: { from: string; to: string; c: Curve }[] = [];
  private dom: { stage: HTMLElement; ink: HTMLCanvasElement; layer: HTMLElement; g: CanvasRenderingContext2D } | null = null;
  private dpr = 1;
  private raf = 0;
  private last = 0;
  private quiet = 0;
  private fresh = true;
  private touched = false;
  private sagging = false;
  private skip = false;
  private drag: Drag | null = null;
  private holding: ReturnType<typeof setTimeout> | undefined;
  private ro: ResizeObserver | null = null;
  private shown: Shown = { scene: { items: [], nodes: [], byId: new Map(), editing: null }, sel: null, link: null, sides: [] };
  private wantFit = false;
  private pinch = 1;
  private layerCss = '';
  private gliding = false;
  private row = { el: null as HTMLCanvasElement | null, key: '' };

  constructor(private hands: Hands) {}

  attach(stage: HTMLElement, ink: HTMLCanvasElement, layer: HTMLElement) {
    this.dom = { stage, ink, layer, g: ink.getContext('2d')! };
    this.layerCss = '';
    this.gliding = false;
    this.resize();
    this.fit(true);
    stage.addEventListener('wheel', this.onWheel, { passive: false });
    // Safari reports a trackpad pinch with its own events.
    stage.addEventListener('gesturestart', this.onPinch, { passive: false });
    stage.addEventListener('gesturechange', this.onPinch, { passive: false });
    this.ro = new ResizeObserver(() => {
      this.resize();
      if (!this.touched) this.fit(true);
      this.wake();
    });
    this.ro.observe(stage);
  }

  detach() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    clearTimeout(this.holding);
    this.ro?.disconnect();
    const stage = this.dom?.stage;
    stage?.removeEventListener('wheel', this.onWheel);
    stage?.removeEventListener('gesturestart', this.onPinch);
    stage?.removeEventListener('gesturechange', this.onPinch);
    this.dom = null;
  }

  /** New data from React. */
  show(shown: Shown) {
    if (shown.scene !== this.shown.scene) {
      const { byId } = shown.scene;
      for (const id of this.live.keys()) if (!byId.has(id)) this.live.delete(id);
      for (const key of this.lines.keys()) if (key !== 'ghost' && !byId.has(key.split('>')[0])) this.lines.delete(key);
      if (this.drag && this.drag.type !== 'pan' && !byId.has(this.drag.id)) this.drag = null;
    }
    this.shown = shown;
    this.wake();
  }

  /** Text sizes changed because a font arrived. */
  refit() { if (!this.touched) this.fit(true); this.wake(); }

  setNode(id: string, el: HTMLElement | null) {
    if (!el) { this.els.delete(id); return; }
    this.els.set(id, el);
    const l = this.live.get(id);
    if (l) l.css = '';
    else el.style.transform = 'scale(0)'; // out of sight until its first frame
    this.wake();
  }
  setPlus(i: number, el: HTMLElement | null) { this.plus[i] = el; this.wake(); }
  setLink(el: HTMLElement | null) { this.linkEl = el; this.wake(); }

  bubble(id: string) { const l = this.live.get(id); if (l) { l.vs += 2.6; this.wake(); } }

  // ---------- view ----------
  private resize() {
    if (!this.dom) return;
    const { stage, ink } = this.dom;
    this.W = stage.clientWidth || this.W;
    this.H = stage.clientHeight || this.H;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    ink.width = this.W * this.dpr;
    ink.height = this.H * this.dpr;
  }
  screen(e: { clientX: number; clientY: number }): Point {
    if (!this.dom) return { x: 0, y: 0 };
    const r = this.dom.stage.getBoundingClientRect();
    const k = this.W / (r.width || this.W);
    return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
  }
  board(e: { clientX: number; clientY: number }): Point {
    const q = this.screen(e);
    return { x: (q.x - this.view.x) / this.view.z, y: (q.y - this.view.y) / this.view.z };
  }
  /** Where a thought is on screen, once any movement has settled. */
  onScreen(id: string) {
    const n = this.shown.scene.byId.get(id), v = this.goal;
    return n ? { x: n.item.x * v.z + v.x, y: n.item.y * v.z + v.y, w: n.box.w * v.z } : null;
  }
  /** The board point in the middle of the screen. */
  middle(): Point { return { x: (this.W / 2 - this.view.x) / this.view.z, y: (this.H / 2 - this.view.y) / this.view.z }; }

  zoomAt(x: number, y: number, k: number) {
    const g = this.goal;
    const z = clamp(g.z * k, 0.25, 2.2);
    g.x = x - ((x - g.x) * z) / g.z;
    g.y = y - ((y - g.y) * z) / g.z;
    g.z = z;
    this.touched = true;
    this.wake();
  }
  zoom(k: number) { this.zoomAt(this.W / 2, this.H / 2, k); }

  /** Shows the whole map. Waits for the next frame, so a change made just before is counted. */
  fit(now = false) {
    if (!now) { this.wantFit = true; this.wake(); return; }
    this.frameAll();
    this.view = { ...this.goal };
  }
  private frameAll() {
    const nodes = this.shown.scene.nodes.filter((n) => !n.ghost);
    if (!nodes.length) return;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const { item: n, box: b } of nodes) {
      x0 = Math.min(x0, n.x - b.w / 2);
      x1 = Math.max(x1, n.x + b.w / 2);
      y0 = Math.min(y0, n.y - b.h / 2);
      y1 = Math.max(y1, n.y + b.h / 2);
    }
    const small = this.W < 760, padX = small ? 24 : 64, top = 96, low = small ? 156 : 112;
    const z = clamp(Math.min((this.W - padX * 2) / (x1 - x0), (this.H - top - low) / (y1 - y0)), 0.25, 1.15);
    this.goal = { z, x: this.W / 2 - ((x0 + x1) / 2) * z, y: top + (this.H - top - low) / 2 - ((y0 + y1) / 2) * z };
    this.wake();
  }
  /** The Fit button: the map also follows the window again. */
  fitAgain() { this.touched = false; this.fit(); }

  reveal(n: Point) {
    const g = this.goal, x = n.x * g.z + g.x, y = n.y * g.z + g.y, m = 120;
    if (x < m) g.x += m - x;
    if (x > this.W - m) g.x -= x - this.W + m;
    if (y < 110) g.y += 110 - y;
    if (y > this.H - 130) g.y -= y - this.H + 130;
    this.wake();
  }

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.touched = true;
    const unit = e.deltaMode === 1 ? 18 : 1;
    if (e.ctrlKey || e.metaKey) {
      const q = this.screen(e);
      this.zoomAt(q.x, q.y, Math.exp(-clamp(e.deltaY * unit, -60, 60) * 0.011));
    } else {
      this.goal.x -= e.deltaX * unit;
      this.goal.y -= e.deltaY * unit;
      this.wake();
    }
  };
  private onPinch = (event: Event) => {
    event.preventDefault();
    const e = event as Event & { scale: number; clientX: number; clientY: number };
    if (e.type === 'gesturestart') { this.pinch = 1; return; }
    const q = this.screen(e);
    this.zoomAt(q.x, q.y, e.scale / this.pinch);
    this.pinch = e.scale;
  };

  // ---------- the loop ----------
  wake() {
    this.quiet = 0;
    if (!this.raf && this.dom) { this.last = 0; this.raf = requestAnimationFrame(this.frame); }
  }

  private frame = (t: number) => {
    // this.raf stays set until the end, so a wake() from inside a frame cannot start a second loop.
    if (!this.dom) { this.raf = 0; return; }
    if (this.wantFit) { this.wantFit = false; this.frameAll(); }
    const dt = Math.min(0.034, this.last ? (t - this.last) / 1000 : 0.016), still = calm();
    this.last = t;
    const { scene, sel, sides } = this.shown, { drag, view: v, goal: g } = this;
    let busy = !!drag?.moved;
    const ease = still ? 1 : 1 - Math.exp(-dt * 16);
    (['x', 'y', 'z'] as const).forEach((k) => {
      const d = g[k] - v[k];
      if (Math.abs(d) > (k === 'z' ? 0.0005 : 0.1)) { v[k] += d * ease; busy = true; } else v[k] = g[k];
    });

    for (const node of scene.nodes) {
      const { item: n, box: b } = node;
      const l = this.live.get(n.id) ?? this.arrive(node, still);
      const el = this.els.get(n.id);
      l.w = b.w;
      l.h = b.h;
      if (l.wait > 0) {
        l.wait -= dt;
        busy = true;
        const p = n.parent && this.live.get(n.parent);
        if (p) { l.x = p.x; l.y = p.y; }
        if (el && l.css !== 'scale(0)') el.style.transform = l.css = 'scale(0)';
        if (l.wait <= 0 && n.parent) this.bubble(n.parent);
        continue;
      }
      const held = drag?.moved && drag.type === 'node' && (drag.id === n.id || (drag.all && node.main === drag.id)) ? drag : null;
      const tx = held ? n.x + held.dx : n.x, ty = held ? n.y + held.dy : n.y;
      if (still) {
        l.x = tx; l.y = ty; l.s = node.ghost ? 0 : 1; l.vx = l.vy = l.vs = 0;
      } else {
        // the held thought follows the hand closely; the rest of the map trails a little when the centre is moved
        const lead = held?.id === n.id, K = lead ? 1500 : held ? 420 : 300, D = lead ? 58 : held ? 30 : 21, grow = node.ghost ? 0 : lead ? 1.03 : 1;
        const h = dt / 4;
        for (let i = 0; i < 4; i++) {
          l.vx += (K * (tx - l.x) - D * l.vx) * h;
          l.vy += (K * (ty - l.y) - D * l.vy) * h;
          l.x += l.vx * h;
          l.y += l.vy * h;
          l.vs += (330 * (grow - l.s) - (node.ghost ? 40 : 17) * l.vs) * h;
          l.s = Math.max(0, l.s + l.vs * h);
        }
        if (Math.abs(l.vx) + Math.abs(l.vy) > 2 || Math.abs(tx - l.x) + Math.abs(ty - l.y) > 0.1 || Math.abs(l.vs) > 0.01 || Math.abs(grow - l.s) > 0.002) busy = true;
      }
      if (el) {
        const ax = Math.min(0.09, Math.abs(l.vx) / 9000), ay = Math.min(0.09, Math.abs(l.vy) / 9000);
        const css = `translate(${(l.x - b.w / 2).toFixed(2)}px, ${(l.y - b.h / 2).toFixed(2)}px) scale(${(l.s * (1 + ax - ay * 0.6)).toFixed(4)}, ${(l.s * (1 + ay - ax * 0.6)).toFixed(4)})`;
        if (css !== l.css) el.style.transform = l.css = css;
      }
    }
    this.fresh = false;

    const layerCss = `translate(${v.x.toFixed(2)}px, ${v.y.toFixed(2)}px) scale(${v.z.toFixed(4)})`;
    if (layerCss !== this.layerCss) { this.dom.layer.style.transform = this.layerCss = layerCss; this.glide(true); }
    this.paint(this.dom.g, dt, still);
    if (this.sagging) busy = true;
    const at = sel && this.live.get(sel);
    if (at) sides.forEach((dir, i) => {
      const el = this.plus[i];
      if (el) el.style.transform = `translate(${at.x + dir * (at.w / 2 + 28)}px, ${at.y}px) scale(${Math.min(1.4, 1 / Math.max(0.7, v.z))})`;
    });
    if (this.linkEl && this.linkMid) this.linkEl.style.transform = `translate(${this.linkMid[0]}px, ${this.linkMid[1]}px)`;
    this.quiet = busy ? 0 : this.quiet + 1;
    if (this.quiet < 4) this.raf = requestAnimationFrame(this.frame);
    else { this.raf = this.last = 0; this.glide(false); }
  };

  /** While the view moves, the browser slides one finished picture of the thoughts. At rest it draws them sharp again. */
  private glide(on: boolean) {
    if (on === this.gliding || !this.dom) return;
    this.gliding = on;
    this.dom.layer.style.willChange = on ? 'transform' : '';
  }

  /** The first time a thought is drawn. It grows out of its parent, or from where it was dropped. */
  private arrive({ item: n }: Node, still: boolean): Live {
    const plan = arrivals.get(n.id);
    arrivals.delete(n.id);
    const p = plan?.from ?? ((!this.fresh || plan) && n.parent ? this.live.get(n.parent) : undefined);
    const l = p && !still ? start(p.x, p.y) : start(n.x, n.y);
    if (still || (this.fresh && !plan)) l.s = 1;
    if (plan && !still) l.wait = plan.wait;
    this.live.set(n.id, l);
    return l;
  }

  // ---------- drawing ----------
  /** The path between two thoughts. Its ends glide around the boxes and its middle lags behind, so it flexes when either end moves. */
  private route(key: string, a: Body, b: Body, dt: number, still: boolean): Route {
    const dx = b.x - a.x, dy = b.y - a.y, gx = Math.abs(dx) - (a.w + b.w) / 2, gy = Math.abs(dy) - (a.h + b.h) / 2, up = gx < 18 && gy > gx, sx = dx >= 0 ? 1 : -1, sy = dy >= 0 ? 1 : -1;
    const want = up ? [0, (sy * a.h) / 2, 0, (-sy * b.h) / 2, 0, sy] : [(sx * a.w) / 2, 0, (-sx * b.w) / 2, 0, sx, 0];
    let e = this.lines.get(key);
    if (!e || still) this.lines.set(key, (e = { o: want.slice(), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, vx: 0, vy: 0 }));
    const k = 1 - Math.exp(-dt * 18), o = e.o;
    want.forEach((w, i) => { o[i] += (w - o[i]) * k; });
    const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, h = dt / 3;
    for (let i = 0; i < 3; i++) {
      e.vx += (240 * (cx - e.mx) - 15 * e.vx) * h;
      e.vy += (240 * (cy - e.my) - 15 * e.vy) * h;
      e.mx += e.vx * h;
      e.my += e.vy * h;
    }
    const lx = clamp(e.mx - cx, -46, 46), ly = clamp(e.my - cy, -46, 46);
    if (Math.abs(lx) + Math.abs(ly) > 0.2 || Math.abs(e.vx) + Math.abs(e.vy) > 2 || want.some((w, i) => Math.abs(w - o[i]) > 0.3)) this.sagging = true;
    const p: Pair = [a.x + o[0] * a.s, a.y + o[1] * a.s], q: Pair = [b.x + o[2] * b.s, b.y + o[3] * b.s];
    const far = Math.max(3, Math.min(Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.45, Math.max(0, up ? gy : gx) * 0.9 + 4));
    return { p, q, dx: o[4], dy: o[5], far, lx: lx * 1.25, ly: ly * 1.25 };
  }
  private curve(r: Route, line: Line): Curve {
    const { p, q } = r;
    if (line === 'Straight') return [p, [p[0] + (q[0] - p[0]) / 3 + r.lx, p[1] + (q[1] - p[1]) / 3 + r.ly], [p[0] + ((q[0] - p[0]) * 2) / 3 + r.lx, p[1] + ((q[1] - p[1]) * 2) / 3 + r.ly], q];
    return [p, [p[0] + r.dx * r.far + r.lx, p[1] + r.dy * r.far + r.ly], [q[0] - r.dx * r.far + r.lx, q[1] - r.dy * r.far + r.ly], q];
  }
  private at(c: Curve, t: number): Pair {
    const u = 1 - t;
    const f = (i: 0 | 1) => u * u * u * c[0][i] + 3 * u * u * t * c[1][i] + 3 * u * t * t * c[2][i] + t * t * t * c[3][i];
    return [f(0), f(1)];
  }
  private arrow(g: CanvasRenderingContext2D, c: Curve, color: string, width: number) {
    const end = c[3], back = this.at(c, 0.93), a = Math.atan2(end[1] - back[1], end[0] - back[0]);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(...c[0]);
    g.bezierCurveTo(...c[1], ...c[2], ...c[3]);
    g.stroke();
    g.beginPath();
    g.moveTo(end[0] - Math.cos(a - 0.5) * 11, end[1] - Math.sin(a - 0.5) * 11);
    g.lineTo(...end);
    g.lineTo(end[0] - Math.cos(a + 0.5) * 11, end[1] - Math.sin(a + 0.5) * 11);
    g.stroke();
  }

  /** One line of the background dots, drawn once per zoom level and then stamped down the board. */
  private dotRow(step: number, r: number) {
    const { row, dpr: d, W } = this, key = [step, r, d, W].join(), el = (row.el ??= document.createElement('canvas'));
    if (row.key === key) return el;
    row.key = key;
    el.width = Math.ceil((W + step * 2) * d);
    el.height = Math.ceil(4 * d);
    const g = el.getContext('2d')!;
    g.scale(d, d);
    g.fillStyle = 'rgba(180, 169, 186, 0.62)';
    g.beginPath();
    for (let x = step; x < W + step * 2; x += step) { g.moveTo(x + r, 2); g.arc(x, 2, r, 0, TAU); }
    g.fill();
    return el;
  }

  private paint(g: CanvasRenderingContext2D, dt: number, still: boolean) {
    const { view: v, dpr: d } = this, { scene, link } = this.shown;
    this.sagging = false;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, this.W, this.H);
    let step = 22 * v.z;
    while (step < 13) step *= 2;
    const r = clamp(1.1 * v.z, 0.8, 1.6);
    const row = this.dotRow(step, r), left = (((v.x % step) + step) % step) - step;
    for (let y = ((v.y % step) + step) % step; y < this.H; y += step) g.drawImage(row, left, y - 2, row.width / d, row.height / d);
    g.translate(v.x, v.y);
    g.scale(v.z, v.z);
    g.lineCap = 'round';
    g.lineJoin = 'round';

    for (const { item: n, box: size, tone, line, dash, fat } of scene.nodes) {
      const a = n.parent && this.live.get(n.parent), b = this.live.get(n.id);
      if (!a || !b) continue;
      const e = this.route(n.id, a, b, dt, still);
      g.strokeStyle = tone;
      g.lineWidth = fat === 'Thin' ? 1.1 : fat === 'Thick' ? 4 : size.d === 1 ? 2.4 : 1.8;
      g.globalAlpha = Math.min(1, b.s * 1.6);
      g.setLineDash(dash === 'Dashed' ? [9, 8] : dash === 'Dotted' ? [0.1, 7] : []);
      g.beginPath();
      g.moveTo(...e.p);
      if (line === 'Elbow') {
        const up = Math.abs(e.dy) > Math.abs(e.dx), mx = (e.p[0] + e.q[0]) / 2 + e.lx, my = (e.p[1] + e.q[1]) / 2 + e.ly;
        const c1: Pair = up ? [e.p[0], my] : [mx, e.p[1]], c2: Pair = up ? [e.q[0], my] : [mx, e.q[1]], bend = Math.min(10, Math.hypot(c1[0] - c2[0], c1[1] - c2[1]) / 2);
        g.arcTo(...c1, ...c2, bend);
        g.arcTo(...c2, ...e.q, bend);
        g.lineTo(...e.q);
      } else {
        const c = this.curve(e, line);
        g.bezierCurveTo(...c[1], ...c[2], ...c[3]);
      }
      g.stroke();
    }
    g.setLineDash([]);
    g.globalAlpha = 1;
    this.arrows = [];
    this.linkMid = null;

    const grown = (l: Body, w: number): Body => ({ x: l.x, y: l.y, s: l.s, w: l.w + w, h: l.h + w });
    for (const { item: n, ghost } of scene.nodes) for (const t of n.to ?? []) {
      const a = this.live.get(n.id), b = this.live.get(t);
      if (!a || !b || ghost) continue;
      const c = this.curve(this.route(n.id + '>' + t, grown(a, 10), grown(b, 14), dt, still), 'Curved');
      const on = link?.from === n.id && link.to === t;
      this.arrows.push({ from: n.id, to: t, c });
      if (on) this.linkMid = this.at(c, 0.5);
      this.arrow(g, c, on ? INK : '#6E6579', on ? 2.6 : 1.7);
    }

    const k = this.drag;
    if (k?.type === 'link' && k.moved) {
      const a = this.live.get(k.id), hit = k.over ? this.live.get(k.over) : undefined;
      const b = hit ? grown(hit, 14) : { x: k.x, y: k.y, w: 2, h: 2, s: 1 };
      if (a) this.arrow(g, this.curve(this.route('ghost', a, b, dt, still), 'Curved'), INK, 2);
      if (hit) {
        g.lineWidth = 2;
        g.beginPath();
        g.roundRect(hit.x - hit.w / 2 - 6, hit.y - hit.h / 2 - 6, hit.w + 12, hit.h + 12, 12);
        g.stroke();
      }
    }
  }

  // ---------- hands ----------
  private hit(q: Point, not: string): string | null {
    const { items } = this.shown.scene;
    for (let i = items.length - 1; i >= 0; i--) {
      const l = this.live.get(items[i].id);
      if (items[i].id !== not && l && Math.abs(q.x - l.x) < l.w / 2 + 6 && Math.abs(q.y - l.y) < l.h / 2 + 6) return items[i].id;
    }
    return null;
  }

  grab(e: { button: number; clientX: number; clientY: number; pointerType: string }, what: Grab) {
    if (e.button > 0) return;
    this.skip = false;
    const q = this.screen(e);
    this.drag = { ...what, sx: q.x, sy: q.y, dx: 0, dy: 0, moved: false, gx: 0, gy: 0, x: 0, y: 0, over: null };
    if (e.pointerType === 'touch' && what.type === 'node') {
      clearTimeout(this.holding);
      this.holding = setTimeout(() => {
        if (!this.drag || this.drag.moved) return;
        this.drag = null;
        this.skip = true;
        this.hands.hold(what.id, q);
      }, 480);
    }
  }

  move(e: { clientX: number; clientY: number; pointerId: number }) {
    const k = this.drag;
    if (!k) return;
    const q = this.screen(e);
    if (!k.moved) {
      if (Math.hypot(q.x - k.sx, q.y - k.sy) < 5) return;
      k.moved = true;
      clearTimeout(this.holding);
      try { this.dom?.stage.setPointerCapture(e.pointerId); } catch {}
      if (k.type === 'pan') { k.gx = this.goal.x; k.gy = this.goal.y; }
      if (k.type === 'node' && this.shown.sel !== k.id) this.hands.select(k.id);
    }
    if (k.type === 'pan') { this.goal.x = k.gx + q.x - k.sx; this.goal.y = k.gy + q.y - k.sy; this.touched = true; }
    if (k.type === 'node') { k.dx = (q.x - k.sx) / this.view.z; k.dy = (q.y - k.sy) / this.view.z; }
    if (k.type === 'link') { const p = this.board(e); k.x = p.x; k.y = p.y; k.over = this.hit(p, k.id); }
    this.wake();
  }

  drop(e: { clientX: number; clientY: number }) {
    const k = this.drag;
    clearTimeout(this.holding);
    this.drag = null;
    if (!k) return;
    if (!k.moved) {
      if (k.type !== 'pan') return;
      const p = this.board(e);
      const near = this.arrows.find((a) => {
        for (let i = 1; i < 24; i++) { const m = this.at(a.c, i / 24); if (Math.hypot(m[0] - p.x, m[1] - p.y) < 9) return true; }
        return false;
      });
      this.hands.pickArrow(near ? { from: near.from, to: near.to } : null);
      return;
    }
    // The click that follows a drag is not a click.
    this.skip = true;
    setTimeout(() => { this.skip = false; }, 0);
    this.lines.delete('ghost');
    this.touched = true;
    if (k.type === 'node') this.hands.dropNode(k.id, k.dx, k.dy);
    if (k.type === 'link') this.hands.dropLink(k.id, k.over, { x: k.x, y: k.y });
    this.wake();
  }

  /** The browser took the pointer away: put everything back. */
  letGo() { clearTimeout(this.holding); this.drag = null; this.lines.delete('ghost'); this.wake(); }

  /** True if this click only ends a drag or a long press. */
  wasDrag() { const was = this.skip; this.skip = false; return was; }
}

/** Keeps the wheel fully on screen. */
export const keepWheelIn = (p: Point, W: number, H: number): Point => ({ x: clamp(p.x, 162, W - 162), y: clamp(p.y, 162, H - 162) });
