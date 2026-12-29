'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BoardView } from '@/components/board/BoardView';
import { ListView } from '@/components/list/ListView';
import { SprintView } from '@/components/sprint/SprintView';
import { Logo } from '@/components/ui/Logo';
import { Stroke } from '@/components/ui/Stroke';
import { MicPanel } from '@/components/voice/MicPanel';
import { startFonts, useFonts } from '@/lib/map/fonts';
import { closeNotes, closeWheel, hideToast, itemsOf, leaveSoon, loadFiles, openFile, redo, setView, undo, useApp, type View } from '@/lib/store/files';
import { useSettings } from '@/lib/store/settings';
import { cancelVoice, setNavigator, speak, useVoice } from '@/lib/voice/flow';
import css from './frame.module.css';
import { InputBar } from './InputBar';

const VIEWS: [View, string][] = [['map', 'Map'], ['sprint', 'Sprint'], ['list', 'List']];
const typing = (t: EventTarget | null) => t instanceof HTMLElement && t.matches('input, textarea');
/** Space presses a focused button, as everywhere. A thought is the exception: Enter selects it, so Space is free. */
const pressing = (t: EventTarget | null) => t instanceof HTMLElement && t.matches('button:not([data-thought]), [role="menuitem"]');

function Toast() {
  const toast = useApp((s) => s.toast);
  const canUndo = useApp((s) => !!s.toast?.undoFor && s.toast.undoFor === itemsOf(s) && s.past.length > 0);
  return (
    <div className={css.toast} role="status">
      {toast && (
        <div key={toast.text} className="a-pop">
          <span>{toast.text}</span>
          {canUndo && <button type="button" onClick={() => { hideToast(); undo(); }}>Undo</button>}
        </div>
      )}
    </div>
  );
}

export function FileScreen({ id, first }: { id: string; first: View }) {
  const router = useRouter();
  const open = useApp((s) => s.openId === id);
  const view = useApp((s) => s.view);
  const voiceOn = useVoice((s) => !!s.voice);
  const fonts = useFonts((s) => s.version > 0);
  const [entry, setEntry] = useState('');
  const [spoke, setSpoke] = useState(false);
  if (voiceOn && !spoke) setSpoke(true);

  useEffect(() => {
    let here = true;
    void startFonts();
    useSettings.getState().load();
    setNavigator((path) => router.replace(path));
    const asked = new URLSearchParams(location.search).get('view');
    void loadFiles().then(() => {
      if (here && !openFile(id, asked === 'sprint' || asked === 'list' ? asked : first)) router.replace('/files');
    });
    return () => { here = false; leaveSoon(id); };
  }, [id, first, router]);

  // The address follows the view without adding a history step, so Back always leaves the file.
  useEffect(() => {
    if (!open) return;
    const path = '/files/' + id + (view === 'map' ? '' : '?view=' + view);
    if (location.pathname === '/files/' + id && location.pathname + location.search !== path) window.history.replaceState(null, '', path);
  }, [open, id, view]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const s = useApp.getState();
        if (s.wheel) closeWheel();
        else if (s.notes) closeNotes();
        else if (useVoice.getState().voice) cancelVoice();
      } else if (e.key === ' ' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && !typing(e.target) && !pressing(e.target)) {
        const s = useApp.getState();
        if (s.openId !== id || s.wheel || s.notes || useVoice.getState().voice) return;
        e.preventDefault();
        if (!e.repeat) speak();
      } else if ((e.ctrlKey || e.metaKey) && !e.altKey && !typing(e.target)) {
        const key = e.key.toLowerCase();
        if (key !== 'z' && key !== 'y') return;
        e.preventDefault();
        if (key === 'y' || e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [id]);

  return (
    <div className={css.frame}>
      <header className={css.top}>
        <div className={css.side}>
          <button type="button" className={css.back} onClick={() => router.push('/files')}><Stroke d="M12.5 4L6.5 10L12.5 16" size={20} width={2.6} />Your files</button>
        </div>
        <div role="group" aria-label="Way of working" className={css.tabs}>
          {VIEWS.map(([v, label]) => <button key={v} type="button" aria-pressed={open ? v === view : v === first} onClick={() => setView(v)}>{label}</button>)}
        </div>
        <div className={css.side + ' ' + css.far}><Link href="/" aria-label="Symaptic home"><Logo /></Link></div>
      </header>
      {open && fonts && (
        <main className={css.main}>
          {view === 'map' && <BoardView />}
          {view === 'list' && <ListView />}
          {view === 'sprint' && <SprintView />}
          <Toast />
          {voiceOn ? <MicPanel /> : <InputBar entry={entry} setEntry={setEntry} returning={spoke} />}
        </main>
      )}
    </div>
  );
}
