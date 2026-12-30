'use client';
import { memo, useCallback } from 'react';
import { EditField } from '@/components/ui/EditField';
import { thoughtKey } from '@/components/ui/keys';
import type { BoardEngine } from '@/lib/board/engine';
import { INK, mix, over } from '@/lib/map/colour';
import type { Box } from '@/lib/map/measure';
import { outline } from '@/lib/map/outline';
import { track } from '@/lib/map/text';
import { isMain } from '@/lib/map/tree';
import type { Item } from '@/lib/map/types';
import { moveItem, openNotes, openWheel, rename, select } from '@/lib/store/files';
import { keepWheelIn } from '@/lib/board/engine';
import css from './board.module.css';

const STEP: Record<string, [number, number]> = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] };

export function wheelOn(engine: BoardEngine, id: string) {
  engine.letGo();
  const at = engine.onScreen(id);
  if (at) openWheel({ id, mode: 'menu', spot: { x: 0, y: 0 }, ...keepWheelIn(at, engine.W, engine.H) });
}

type Props = { engine: BoardEngine; item: Item; box: Box; tone: string; sel: boolean; editing: boolean; ghost: boolean };

export const Thought = memo(function Thought({ engine, item: n, box: b, tone, sel, editing, ghost }: Props) {
  const el = useCallback((node: HTMLDivElement | null) => engine.setNode(n.id, node), [engine, n.id]);
  const bare = b.shape === 'Underline' || b.shape === 'Text only';
  const ink = b.d === 0 && !bare ? over(tone) : INK;
  const type = { color: ink, fontSize: b.size, fontWeight: b.weight };
  const notes = n.notes?.length ?? 0;
  return (
    <div
      ref={el} className={ghost ? css.node + ' ' + css.ghost : css.node} aria-hidden={ghost || undefined} style={{ width: b.w, height: b.h, zIndex: sel ? 3 : b.d === 0 ? 2 : 1 }}
      onPointerDown={(e) => { e.stopPropagation(); if (!editing) engine.grab(e, { type: 'node', id: n.id, all: isMain(n) }); }}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); wheelOn(engine, n.id); }}
    >
      <svg width={b.w} height={b.h} aria-hidden="true" style={{ filter: bare || b.d ? 'none' : 'drop-shadow(0 6px 14px rgba(41,34,50,0.18))' }}>
        {/* A filter on every thought makes a big map slow, so the small ones get a plain shape as their shadow. */}
        {!bare && b.d > 0 && <path d={outline(b.shape, b.w, b.h)} transform="translate(0 1.5)" fill="rgba(41,34,50,0.06)" />}
        <path
          d={outline(b.shape, b.w, b.h)} strokeLinejoin="round" strokeWidth={b.shape === 'Underline' ? 2 : 1.25}
          fill={bare ? 'none' : b.d === 0 ? tone : b.d === 1 ? mix(tone, 0.17) : '#FFFFFF'}
          stroke={b.d === 0 && !bare ? 'none' : b.d < 2 || n.color || bare ? tone : '#D8D1DB'}
        />
      </svg>
      {sel && <span className={css.ring + ' a-ring'} aria-hidden="true" />}
      {editing ? <EditField id={n.id} label="Edit this thought" hint={b.d ? 'New thought' : 'What’s the topic?'} className={css.edit} style={type} /> : (
        <button
          type="button" className={css.thought} dir="auto" data-thought={n.id} aria-pressed={sel} tabIndex={ghost ? -1 : undefined}
          style={{ ...type, padding: `0 ${b.pad}px`, letterSpacing: track(n.text, '-0.005em') }}
          onClick={() => { if (!engine.wasDrag()) select(n.id); }}
          onDoubleClick={() => rename(n.id)}
          onKeyDown={(e) => {
            if (thoughtKey(e, n.id)) return;
            if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) { e.preventDefault(); e.stopPropagation(); wheelOn(engine, n.id); }
            else if (STEP[e.key]) { e.preventDefault(); moveItem(n.id, ...STEP[e.key]); }
          }}
        >{n.text}</button>
      )}
      {notes > 0 && <button type="button" className={css.badge} aria-label={notes + (notes === 1 ? ' comment' : ' comments')} onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()} onClick={() => openNotes(n.id)}>{notes}</button>}
    </div>
  );
});
