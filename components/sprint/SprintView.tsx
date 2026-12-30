'use client';
import { HUES } from '@/lib/map/colour';
import { count } from '@/lib/map/text';
import { putSprintOnMap, quickOf, sprintLength, useApp } from '@/lib/store/files';
import css from './sprint.module.css';
import { Timer } from './Timer';

export function SprintView() {
  const quick = useApp(quickOf);
  const left = useApp((s) => s.left);
  const lastMinute = useApp((s) => s.endAt !== null && s.left <= 60 && sprintLength(s) > 60);
  const line = left === 0 ? `Time. That’s ${count(quick.length)} you didn’t have before.` : quick.length ? 'Keep going. You can sort them later.' : 'The clock starts with your first thought. Write everything, sort nothing.';
  return (
    <div className={css.panel}>
      <Timer />
      <p className={css.line} role="status">{line}</p>
      <span className="hidden" role="status">{lastMinute ? 'One minute left' : ''}</span>
      {quick.length > 0 && (
        <>
          <ul className={css.chips}>{quick.map((q, i) => <li key={q.id} dir="auto" style={{ background: HUES[i % HUES.length] }}>{q.text}</li>)}</ul>
          <button type="button" className={css.put} onClick={putSprintOnMap}>Put these on the map</button>
        </>
      )}
    </div>
  );
}
