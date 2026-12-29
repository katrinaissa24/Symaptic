'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Wordmark } from '@/components/ui/Wordmark';
import { fontFamily } from '@/lib/map/fonts';
import { Dots, RULES, SHAPES } from './dots';
import css from './landing.module.css';

export function Landing() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dots = useRef<Dots | null>(null);
  const [at, setAt] = useState(0);
  useEffect(() => {
    const head = fontFamily('--head'), mine = new Dots(canvas.current!, head, setAt);
    dots.current = mine;
    document.fonts.load('800 200px ' + head, '3:00').then(() => { if (dots.current === mine) mine.redraw(); }, () => {});
    return () => { dots.current = null; mine.destroy(); };
  }, []);

  return (
    <div className={css.page} onPointerMove={(e) => dots.current?.point(e)} onPointerLeave={() => dots.current?.point(null)}>
      <canvas ref={canvas} role="img" aria-label="Thousands of colourful dots that swirl in a circle and gather into a mind map, a timer, a list, a light bulb, a flower and the Symaptic logo" />
      <header className={css.header}><Wordmark /><Link href="/files" className={css.open}>Open the app</Link></header>
      <main className={css.words}>
        <h1>Let your<br />thoughts<br /><span className={css.branch}><span>branch out</span>.</span></h1>
        <p>Symaptic is the simplest way to brainstorm. Get everything out, then watch it take shape.</p>
        <Link href="/files" className={css.start}>Start brainstorming</Link>
        <div role="group" aria-label="Shape" className={css.tabs}>
          {SHAPES.map((label, i) => <button key={label} type="button" aria-pressed={i === at} style={i === at ? { borderBottomColor: RULES[i] } : undefined} onClick={() => dots.current?.show(i)}>{label}</button>)}
        </div>
      </main>
    </div>
  );
}
