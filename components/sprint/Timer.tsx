'use client';
import { useEffect, useRef, useState } from 'react';
import { clock, readClock } from '@/lib/map/clock';
import { setClock, useApp } from '@/lib/store/files';
import css from './sprint.module.css';

/** The time left. Click it to type another time. */
export function Timer() {
  const left = useApp((s) => s.left);
  const [draft, setDraft] = useState<string | null>(null);
  const before = useRef(''); // what the field said when it opened, as the clock may keep running behind it
  const byKey = useRef(false);
  const button = useRef<HTMLButtonElement>(null);
  const editing = draft !== null;
  useEffect(() => { if (!editing && byKey.current) { byKey.current = false; button.current?.focus(); } }, [editing]);

  // Enter, Escape and clicking away all end by leaving the field, so the time is read in one place.
  const finish = (text: string) => {
    const seconds = text === before.current ? null : readClock(text);
    if (seconds) setClock(seconds);
    setDraft(null);
  };

  return (
    <div role="timer" aria-label="Time left" aria-live="off" className={css.timer}>
      {draft === null ? (
        <button ref={button} type="button" title="Change the time" onClick={() => { before.current = clock(left); setDraft(before.current); }}>{clock(left)}</button>
      ) : (
        <input
          autoFocus aria-label="Minutes and seconds" value={draft} maxLength={5} autoComplete="off" style={{ width: Math.max(4, draft.length) + 'ch' }}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setDraft(e.target.value.replace(/[^\d:]/g, ''))}
          onBlur={(e) => finish(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key !== 'Enter' && e.key !== 'Escape') return;
            e.preventDefault();
            byKey.current = true;
            if (e.key === 'Escape') e.currentTarget.value = before.current;
            e.currentTarget.blur();
          }}
        />
      )}
    </div>
  );
}
