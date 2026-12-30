'use client';
import { memo, useEffect, useRef } from 'react';
import { Settings } from '@/components/settings/Settings';
import { Wordmark } from '@/components/ui/Wordmark';
import { when } from '@/lib/map/dates';
import { startFonts, useFonts } from '@/lib/map/fonts';
import { track } from '@/lib/map/text';
import type { Item, MapFile } from '@/lib/map/types';
import { loadFiles, startNewMap, useApp } from '@/lib/store/files';
import { useSettings } from '@/lib/store/settings';
import css from './files.module.css';
import { go } from './go';
import { thumb } from './thumb';

const CROSS: [number, number, string][] = [
  [46, 10, '#EBCB62'], [46, 28, '#E69E62'], [46, 46, '#D86971'], [46, 64, '#E085AE'], [46, 82, '#BC8CDB'],
  [10, 46, '#69C6B1'], [28, 46, '#94C255'], [64, 46, '#6AB1D5'], [82, 46, '#7795D7'],
];

function Thumb({ items }: { items: Item[] }) {
  const el = useRef<HTMLCanvasElement>(null);
  const fonts = useFonts((s) => s.version);
  useEffect(() => { if (fonts && el.current) thumb(el.current, items); }, [items, fonts]);
  return <canvas ref={el} aria-hidden="true" width={640} height={384} />;
}

const open = (id: string) => go('/files/' + id);

const Card = memo(function Card({ file }: { file: MapFile }) {
  const name = file.items.find((n) => n.id === 'root')!.text;
  return (
    <button type="button" className={css.file} onClick={() => open(file.id)}>
      <Thumb items={file.items} />
      <span className={css.name} dir="auto" style={{ letterSpacing: track(name, '-0.025em') }}>{name}</span>
      <span className={css.date}>{when(file.updatedAt)}</span>
    </button>
  );
});

export function FilesScreen() {
  const files = useApp((s) => s.files);
  useEffect(() => {
    void startFonts();
    void loadFiles();
    useSettings.getState().load();
  }, []);

  return (
    <div className={css.page}>
      <header className={css.header}><Wordmark href="/" /><Settings /></header>
      <main className={css.main}>
        <h1 className={css.title}>Your files</h1>
        <div className={css.grid}>
          <button type="button" className={css.new} onClick={() => open(startNewMap())}>
            <svg width="68" height="68" viewBox="0 0 92 92" aria-hidden="true">{CROSS.map(([x, y, c]) => <circle key={c} cx={x} cy={y} r="7.5" fill={c} />)}</svg>
            Start a new map
          </button>
          {files.map((f) => <Card key={f.id} file={f} />)}
        </div>
      </main>
    </div>
  );
}
