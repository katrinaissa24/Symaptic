'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CROSS, Stroke } from '@/components/ui/Stroke';
import type { BoardEngine } from '@/lib/board/engine';
import { find } from '@/lib/map/tree';
import { MAX_NOTE } from '@/lib/map/types';
import { addNote, closeNotes, cutNote, itemsOf, useApp } from '@/lib/store/files';
import css from './board.module.css';

export function Notes({ engine, id }: { engine: BoardEngine; id: string }) {
  const item = useApp((s) => find(itemsOf(s), id));
  const [draft, setDraft] = useState('');
  const panel = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus({ preventScroll: true }), []);
  useLayoutEffect(() => {
    const at = engine.onScreen(id);
    if (!at || !panel.current) return;
    panel.current.style.left = Math.max(12, Math.min(engine.W - 312, at.x + at.w / 2 + 18)) + 'px';
    panel.current.style.top = Math.max(92, Math.min(engine.H - 330, at.y - 40)) + 'px';
  }, [engine, id]);
  if (!item) return null;
  return (
    <div ref={panel} className={css.notes + ' a-pop'} role="dialog" aria-label="Comments">
      <div className={css.head}>
        <strong dir="auto">{item.text}</strong>
        <button type="button" aria-label="Close comments" onClick={closeNotes}><Stroke d={CROSS} size={12} /></button>
      </div>
      <div className={css.said}>
        {item.notes?.map((c) => <div key={c.id} className={css.note}><span dir="auto">{c.text}</span><button type="button" onClick={() => { cutNote(id, c.id); field.current?.focus(); }}>Delete</button></div>)}
      </div>
      <form className={css.write} onSubmit={(e) => { e.preventDefault(); const text = draft.trim(); if (text) { addNote(id, text); setDraft(''); } }}>
        <input ref={field} aria-label="Write a comment" dir="auto" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a comment" maxLength={MAX_NOTE} autoComplete="off" />
        <button type="submit">Save</button>
      </form>
    </div>
  );
}
