'use client';
import { useEffect, useRef } from 'react';
import { Stroke } from '@/components/ui/Stroke';
import { askNudge, typedWhileThinking, useNudge } from '@/lib/ai/nudge';
import { find } from '@/lib/map/tree';
import { MAX_TEXT } from '@/lib/map/types';
import { addThought, itemsOf, useApp } from '@/lib/store/files';
import { speak } from '@/lib/voice/flow';
import css from './frame.module.css';

export const MIC = 'M12 3.5A3 3 0 0 1 15 6.5V11A3 3 0 0 1 9 11V6.5A3 3 0 0 1 12 3.5ZM5.5 11A6.5 6.5 0 0 0 18.5 11M12 17.5V20.5';

type Props = { entry: string; setEntry: (v: string) => void; returning: boolean };

export function InputBar({ entry, setEntry, returning }: Props) {
  const sprint = useApp((s) => s.view === 'sprint');
  const target = useApp((s) => (find(itemsOf(s), s.sel) ?? find(itemsOf(s), 'root'))?.text ?? '');
  const { question, thinking } = useNudge();
  const mic = useRef<HTMLButtonElement>(null);
  // Focus comes back here when the mic panel closes.
  useEffect(() => { if (returning && document.activeElement === document.body) mic.current?.focus({ preventScroll: true }); }, [returning]);

  return (
    <div className={css.dock}>
      <form className={css.bar} onSubmit={(e) => { e.preventDefault(); if (addThought(entry)) setEntry(''); }}>
        <input
          aria-label={sprint ? 'Your next thought' : 'Add a thought to ' + target} dir="auto" value={entry} maxLength={MAX_TEXT} autoComplete="off"
          placeholder={question ?? (sprint ? 'Anything. Go.' : 'Type a thought')}
          onChange={(e) => { typedWhileThinking(); setEntry(e.target.value); }}
        />
        <button type="button" className={css.stuck} aria-disabled={thinking} onClick={() => { if (thinking) return; setEntry(''); void askNudge(); }}>{thinking ? 'Thinking' : 'I’m stuck'}</button>
        <button ref={mic} type="button" className={css.mic} onClick={speak} aria-label="Speak your thoughts" title="Speak your thoughts"><Stroke d={MIC} size={22} box={24} /></button>
        <button type="submit" className={css.add}>Add</button>
      </form>
      <span className="hidden" role="status">{thinking ? 'Thinking' : question}</span>
    </div>
  );
}
