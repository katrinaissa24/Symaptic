'use client';
import { useEffect, useRef, useState } from 'react';
import { Stroke } from '@/components/ui/Stroke';
import type { BoardEngine } from '@/lib/board/engine';
import { GRID, INK, INNER, OUTER, over, tone } from '@/lib/map/colour';
import { find } from '@/lib/map/tree';
import type { Shape } from '@/lib/map/types';
import { begin, closeWheel, duplicateItem, itemsOf, openNotes, plant, removeItem, restyle, setBranch, setWheel, tidy, tidyAll, tryColor, useApp, type WheelMode } from '@/lib/store/files';
import { speak } from '@/lib/voice/flow';
import css from './board.module.css';
import { ICONS, wedge } from './icons';

const MENU = ['Add', 'Duplicate', 'Comment', 'Shape', 'Color', 'Branch', 'Tidy', 'Delete'];
const BOARD = ['Main topic', 'Thought', 'Text', 'Speak', 'Tidy all', 'Fit'];
const SHAPES = ['Rounded', 'Square', 'Pill', 'Ellipse', 'Hexagon', 'Diamond', 'Underline', 'Text only'];
const LINES = ['Curved', 'Straight', 'Elbow', 'Solid', 'Dashed', 'Dotted', 'Thin', 'Thick'];
const BACK = 'M12 4.5L6.5 10L12 15.5', TOP = -Math.PI / 2;

const RINGS: Record<Exclude<WheelMode, 'color' | 'grid'>, { label: string; names: string[] }> = {
  menu: { label: 'Edit this thought', names: MENU },
  board: { label: 'Add to the board', names: BOARD },
  shape: { label: 'Shape', names: SHAPES },
  branch: { label: 'Branch style', names: LINES },
};
const SWATCHES = [
  ...OUTER.map((hex, i) => ({ hex, clip: wedge(96, 142, TOP + (i * Math.PI) / 6, TOP + ((i + 1) * Math.PI) / 6, 4) })),
  ...INNER.map((hex, i) => ({ hex, clip: wedge(56, 91, TOP + ((i - 0.5) * Math.PI) / 4, TOP + ((i + 0.5) * Math.PI) / 4, 4) })),
];

function ColourGrid({ id, now }: { id: string; now: string }) {
  const [hex, setHex] = useState(now.toUpperCase());
  const pick = (c: string) => { setHex(c); tryColor(id, c); };
  return (
    <>
      <div className={css.cells}>{GRID.map((c, i) => <button key={i} type="button" aria-label={c} style={{ background: c }} onClick={() => pick(c)} />)}</div>
      <form className={css.hex} onSubmit={(e) => { e.preventDefault(); closeWheel(); }}>
        <span aria-hidden="true" style={{ background: now }} />
        <input
          aria-label="Hex code" value={hex} maxLength={7} spellCheck={false} autoComplete="off"
          onChange={(e) => {
            let v = e.target.value.trim();
            if (v && v[0] !== '#') v = '#' + v;
            setHex(v);
            if (/^#[0-9a-f]{6}$/i.test(v)) tryColor(id, v.toUpperCase());
          }}
        />
        <button type="submit">Done</button>
      </form>
    </>
  );
}

export function WheelMenu({ engine }: { engine: BoardEngine }) {
  const wheel = useApp((s) => s.wheel)!;
  const now = useApp((s) => { const n = find(itemsOf(s), wheel.id); return n ? tone(itemsOf(s), n) : INK; });
  const area = useRef<HTMLDivElement>(null);
  const { mode, id, spot } = wheel;
  useEffect(() => { area.current?.querySelector<HTMLElement>('button:not([disabled])')?.focus({ preventScroll: true }); }, [mode, id]);

  function choose(name: string) {
    if (mode === 'board') {
      if (name === 'Speak') speak();
      else if (name === 'Tidy all') tidyAll();
      else if (name === 'Fit') { closeWheel(); engine.fitAgain(); }
      else plant(name as 'Main topic' | 'Thought' | 'Text', spot);
      return;
    }
    if (!id) return;
    if (mode === 'shape') restyle(id, { shape: name as Shape }, { wheel: null, focus: { id } });
    else if (mode === 'branch') { const i = LINES.indexOf(name); setBranch(id, i < 3 ? 'line' : i < 6 ? 'dash' : 'fat', name); }
    else if (name === 'Add') begin(id);
    else if (name === 'Duplicate') duplicateItem(id);
    else if (name === 'Comment') openNotes(id);
    else if (name === 'Tidy') tidy(id);
    else if (name === 'Delete') removeItem(id);
    else setWheel(name.toLowerCase() as WheelMode);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLElement>) {
    if (!/^Arrow/.test(e.key) || !(e.target instanceof HTMLButtonElement)) return;
    const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not([disabled])')], i = all.indexOf(e.target);
    if (i < 0) return;
    e.preventDefault();
    // In the grid, up and down move by a row of twelve.
    const row = mode === 'grid' && i < GRID.length ? 12 : 1;
    const by = { ArrowRight: 1, ArrowDown: row, ArrowLeft: -1, ArrowUp: -row }[e.key]!;
    all[(i + by + all.length) % all.length].focus();
  }

  const place = { left: wheel.x, top: wheel.y };
  const quiet = (e: React.SyntheticEvent) => e.stopPropagation();
  const hub = (inset: number, label: string, glyph: string, look: React.CSSProperties, go: () => void, frost = false) => (
    <button type="button" role="menuitem" className={frost ? css.hub + ' ' + css.frost : css.hub} aria-label={label} title={label} onClick={go} style={{ inset, ...look }}><Stroke d={glyph} size={20} width={2} /></button>
  );
  const ring = mode === 'color' || mode === 'grid' ? null : RINGS[mode];
  const step = ring ? (Math.PI * 2) / ring.names.length : 0;

  return (
    <div className={css.over} onPointerDown={closeWheel} onContextMenu={(e) => e.preventDefault()}>
      {mode === 'grid' && id ? (
        <div ref={area} className={css.grid + ' a-pop'} role="dialog" aria-label="Choose a colour" style={place} onPointerDown={quiet} onKeyDown={onKeyDown}><ColourGrid id={id} now={now} /></div>
      ) : (
        <div key={mode} ref={area} className={css.wheel + ' a-roll'} role="menu" aria-label={ring?.label ?? 'Colour'} style={place} onPointerDown={quiet} onKeyDown={onKeyDown}>
          {ring?.names.map((name, i) => {
            const a = TOP + i * step;
            return (
              <button
                key={name} type="button" role="menuitem" aria-label={name} title={name} className={name === 'Delete' ? css.slice + ' ' + css.danger : css.slice}
                disabled={id === 'root' && (name === 'Duplicate' || name === 'Delete')} style={{ clipPath: wedge(54, 142, a - step / 2, a + step / 2, 5) }} onClick={() => choose(name)}
              >
                <span style={{ left: 150 + Math.cos(a) * 98, top: 150 + Math.sin(a) * 98 }}><Stroke d={ICONS[name]} size={24} width={1.7} dash={name === 'Dashed' ? '4 4' : name === 'Dotted' ? '0.1 4' : undefined} />{name}</span>
              </button>
            );
          })}
          {mode === 'color' && SWATCHES.map(({ hex, clip }) => (
            <button key={hex} type="button" role="menuitem" aria-label={hex} title={hex} className={css.swatch} style={{ background: hex + 'DB', clipPath: clip }} onClick={() => id && restyle(id, { color: hex }, { wheel: null, focus: { id } })} />
          ))}
          {mode === 'menu' && hub(100, 'Close', 'M10 10', { background: 'transparent', color: 'transparent' }, closeWheel)}
          {mode === 'board' && hub(124, 'Close', 'M5 5L15 15M15 5L5 15', { background: 'rgba(255,255,255,0.7)' }, closeWheel)}
          {(mode === 'shape' || mode === 'branch') && hub(101, 'Back', BACK, { background: 'rgba(255,255,255,0.55)' }, () => setWheel('menu'), true)}
          {mode === 'color' && hub(106, 'More colours and hex code', 'M10 4V16M4 10H16', { background: now, color: over(now) }, () => setWheel('grid'))}
        </div>
      )}
    </div>
  );
}
