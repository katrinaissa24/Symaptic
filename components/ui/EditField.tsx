'use client';
import { useEffect, useRef } from 'react';
import { MAX_TEXT } from '@/lib/map/types';
import { commitEdit, setDraft, useApp } from '@/lib/store/files';

type Props = { id: string; hint: string; label: string; className: string; style: React.CSSProperties };

/** Where a thought's words are typed, on the map and in the list. */
export function EditField({ id, hint, label, className, style }: Props) {
  const draft = useApp((s) => s.draft);
  const el = useRef<HTMLInputElement>(null);
  useEffect(() => { el.current?.focus({ preventScroll: true }); el.current?.select(); }, []);
  return (
    <input
      ref={el} aria-label={label} dir="auto" className={className} style={style} value={draft} placeholder={hint} maxLength={MAX_TEXT} autoComplete="off"
      onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}
      onChange={(e) => setDraft(e.target.value)}
      // Switching to another window also blurs the field, but the person is not finished typing.
      onBlur={() => { if (document.hasFocus() && useApp.getState().editing === id) commitEdit(); }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Enter') { e.preventDefault(); commitEdit({ refocus: true }); }
        if (e.key === 'Escape') { e.nativeEvent.stopImmediatePropagation(); commitEdit({ keep: false, refocus: true }); }
      }}
    />
  );
}
