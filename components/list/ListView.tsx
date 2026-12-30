'use client';
import { memo, useEffect, useMemo, useRef } from 'react';
import { EditField } from '@/components/ui/EditField';
import { thoughtKey, useThoughtFocus } from '@/components/ui/keys';
import { tone } from '@/lib/map/colour';
import { depth, outlineOrder } from '@/lib/map/tree';
import { itemsOf, rename, select, useApp } from '@/lib/store/files';
import css from './list.module.css';

const SIZE = [30, 19, 17], DOT = [0, 12, 7];

export const ListView = memo(function ListView() {
  const items = useApp(itemsOf);
  const sel = useApp((s) => s.sel);
  const editing = useApp((s) => s.editing);
  const latest = useApp((s) => s.memory.recent[0]);
  const area = useRef<HTMLDivElement>(null);
  useThoughtFocus(area);
  const rows = useMemo(() => outlineOrder(items).map((n) => ({ n, d: depth(items, n), color: tone(items, n) })), [items]);

  const before = useRef(latest);
  useEffect(() => {
    if (latest && latest !== before.current) area.current?.querySelector(`[data-thought="${CSS.escape(latest)}"]`)?.scrollIntoView({ block: 'nearest' });
    before.current = latest;
  }, [latest]);

  return (
    <div className={css.scroll} ref={area}>
      <div className={css.list}>
        {rows.map(({ n, d, color }) => {
          const k = Math.min(d, 2), look = { fontSize: SIZE[k], fontWeight: k < 2 ? 600 : 500 };
          return (
            <div key={n.id} style={{ paddingLeft: Math.max(0, d - 1) * 32, marginTop: d === 1 ? 18 : d === 0 && n.id !== 'root' ? 40 : 0 }}>
              {editing === n.id ? <EditField id={n.id} label="Rename this thought" hint={d ? 'New thought' : 'What’s the topic?'} className={css.edit} style={look} /> : (
                <button type="button" className={css.row} style={look} data-thought={n.id} aria-pressed={sel === n.id} onClick={() => select(n.id)} onDoubleClick={() => rename(n.id)} onKeyDown={(e) => thoughtKey(e, n.id)}>
                  <span aria-hidden="true" className={css.dot} style={{ width: DOT[k], height: DOT[k], background: color }} />
                  <span className={css.text} dir="auto">{n.text}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
});
