'use client';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CROSS, Stroke } from '@/components/ui/Stroke';
import { useThoughtFocus } from '@/components/ui/keys';
import { board } from '@/lib/board/bridge';
import { BoardEngine, keepWheelIn } from '@/lib/board/engine';
import { handleSides, makeScene } from '@/lib/board/scene';
import { useFonts } from '@/lib/map/fonts';
import type { Point } from '@/lib/map/types';
import { begin, commitEdit, connect, cutLink, itemsOf, moveItem, openWheel, redo, select, undo, useApp } from '@/lib/store/files';
import css from './board.module.css';
import { Notes } from './Notes';
import { Thought, wheelOn } from './Thought';
import { WheelMenu } from './WheelMenu';

function makeEngine(): BoardEngine {
  const engine: BoardEngine = new BoardEngine({
    select,
    pickArrow: (link) => { select(null); useApp.setState({ link }); },
    dropNode: moveItem,
    dropLink: (from, over, spot) => (over ? connect(from, over) : begin(from, spot)),
    hold: (id) => wheelOn(engine, id),
  });
  return engine;
}

/** memo, so typing in the input bar does not go through every thought. */
export const BoardView = memo(function BoardView() {
  const items = useApp(itemsOf);
  const ghosts = useApp((s) => s.ghosts);
  const sel = useApp((s) => s.sel);
  const editing = useApp((s) => s.editing);
  const draft = useApp((s) => (s.editing ? s.draft : ''));
  const link = useApp((s) => s.link);
  const wheelOpen = useApp((s) => !!s.wheel);
  const notes = useApp((s) => s.notes);
  const hinted = useApp((s) => s.hinted);
  const canUndo = useApp((s) => s.past.length > 0);
  const canRedo = useApp((s) => s.future.length > 0);
  const fonts = useFonts((s) => s.version);
  const [engine] = useState(makeEngine);
  const stage = useRef<HTMLDivElement>(null);
  const ink = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  useThoughtFocus(layer);

  const scene = useMemo(() => makeScene(items, ghosts, editing ? { id: editing, draft } : null, fonts), [items, ghosts, editing, draft, fonts]);
  const sides = useMemo(() => (editing || wheelOpen ? [] : handleSides(items, sel)), [items, sel, editing, wheelOpen]);

  useLayoutEffect(() => { engine.show({ scene, sel, link, sides }); }, [engine, scene, sel, link, sides]);
  useLayoutEffect(() => {
    engine.attach(stage.current!, ink.current!, layer.current!);
    board.current = engine;
    return () => { board.current = null; engine.detach(); };
  }, [engine]);
  useEffect(() => { engine.refit(); }, [engine, fonts]);

  // The wheel for the empty board, by keyboard.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ContextMenu' && !(e.key === 'F10' && e.shiftKey)) return;
      if (e.target instanceof HTMLElement && e.target.matches('input, textarea')) return;
      if (useApp.getState().wheel) return;
      e.preventDefault();
      openWheel({ id: null, mode: 'board', spot: engine.middle(), ...keepWheelIn({ x: engine.W / 2, y: engine.H / 2 }, engine.W, engine.H) });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [engine]);

  const wheelAt = (e: React.MouseEvent, spot: Point) => openWheel({ id: null, mode: 'board', spot, ...keepWheelIn(engine.screen(e), engine.W, engine.H) });

  return (
    <>
      <div
        ref={stage} className={css.stage} data-board
        onPointerDown={(e) => { commitEdit(); engine.grab(e, { type: 'pan' }); }} onPointerMove={(e) => engine.move(e)} onPointerUp={(e) => engine.drop(e)} onPointerCancel={() => engine.letGo()}
        onDoubleClick={(e) => { if (e.target === stage.current) begin('root', engine.board(e)); }}
        onContextMenu={(e) => { e.preventDefault(); engine.letGo(); wheelAt(e, engine.board(e)); }}
      >
        <canvas ref={ink} aria-hidden="true" className={css.ink} />
        <div ref={layer} className={css.layer}>
          {scene.nodes.map((n) => <Thought key={n.item.id} engine={engine} item={n.item} box={n.box} tone={n.tone} sel={n.item.id === sel} editing={n.item.id === editing} ghost={n.ghost} />)}
          {sides.map((dir, i) => (
            <button
              key={sel + '' + dir} type="button" className={css.plus} ref={(el) => engine.setPlus(i, el)} aria-label="Add a thought here, or drag to connect" title="Click to add, drag to connect"
              onPointerDown={(e) => { e.stopPropagation(); if (sel) engine.grab(e, { type: 'link', id: sel }); }} onDoubleClick={(e) => e.stopPropagation()}
              onClick={() => { if (sel && !engine.wasDrag()) begin(sel, null, dir); }}
            ><span className="a-plus"><Stroke d="M7 1.5V12.5M1.5 7H12.5" size={14} width={2} /></span></button>
          ))}
          {link && <button type="button" className={css.cut} ref={(el) => engine.setLink(el)} aria-label="Remove this arrow" onPointerDown={(e) => e.stopPropagation()} onClick={cutLink}><Stroke d={CROSS} size={12} width={2} /></button>}
        </div>
      </div>
      {wheelOpen && <WheelMenu engine={engine} />}
      {notes && <Notes key={notes} engine={engine} id={notes} />}
      {!hinted && <p className={css.tip}>Right-click anywhere for more</p>}
      <div className={css.tools} role="group" aria-label="View">
        <button type="button" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo"><Stroke d="M6.5 3L3 6.5L6.5 10M3 6.5H10.5A4 4 0 0 1 10.5 14.5H7" size={18} width={1.7} /></button>
        <button type="button" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo"><Stroke d="M11.5 3L15 6.5L11.5 10M15 6.5H7.5A4 4 0 0 0 7.5 14.5H11" size={18} width={1.7} /></button>
        <i aria-hidden="true" />
        <button type="button" onClick={() => engine.zoom(0.8)} aria-label="Zoom out" title="Zoom out"><Stroke d="M3 8H13" size={16} /></button>
        <button type="button" onClick={() => engine.zoom(1.25)} aria-label="Zoom in" title="Zoom in"><Stroke d="M3 8H13M8 3V13" size={16} /></button>
        <button type="button" className={css.fit} onClick={() => engine.fitAgain()} title="Fit everything on screen">Fit</button>
      </div>
    </>
  );
});
