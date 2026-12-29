'use client';
import { useEffect, useRef, useState } from 'react';
import { KeyField } from '@/components/settings/KeyField';
import { MAX_TRANSCRIPT } from '@/lib/ai/schema';
import { calm } from '@/lib/board/bridge';
import { useApp } from '@/lib/store/files';
import { cancelVoice, keySaved, organize, record, recorder, setPlace, setSpoken, useVoice } from '@/lib/voice/flow';
import css from './voice.module.css';

const BARS = Array.from({ length: 28 }, (_, i) => 8 + ((i * 53) % 23));
const DOTS = ['#69C6B1', '#EBCB62', '#D86971', '#BC8CDB'];
const PLACES = [['this', 'This map'], ['new', 'New map']] as const;
const time = (s: number) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

/** Bars that follow the real sound level, and how long the recording is. */
function Meter() {
  const bars = useRef<HTMLDivElement>(null);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const levels = recorder()?.levels(BARS.length);
      if (levels) bars.current?.querySelectorAll('i').forEach((el, i) => { el.style.transform = `scaleY(${(0.35 + levels[i] * 1.1).toFixed(2)})`; });
      raf = requestAnimationFrame(loop);
    };
    if (!calm()) raf = requestAnimationFrame(loop);
    const tick = setInterval(() => setSeconds(recorder()?.seconds() ?? 0), 250);
    return () => { cancelAnimationFrame(raf); clearInterval(tick); };
  }, []);
  return (
    <>
      <div ref={bars} className={css.bars} aria-hidden="true">{BARS.map((h, i) => <i key={i} style={{ height: h }} />)}</div>
      <p className={css.time} role="timer" aria-label="Recording time" aria-live="off">{time(seconds)}</p>
    </>
  );
}

export function MicPanel() {
  const voice = useVoice((s) => s.voice);
  const sprint = useApp((s) => s.view === 'sprint');
  const panel = useRef<HTMLDivElement>(null);
  const step = voice?.step;
  useEffect(() => {
    const inner = panel.current?.querySelector<HTMLElement>('textarea, input');
    (inner ?? panel.current)?.focus({ preventScroll: true });
  }, [step]);
  if (!voice) return null;

  const waiting = step === 'transcribe' || step === 'sort';
  const resend = step === 'listen' && voice.retry === 'send';
  return (
    <div className={css.dock}>
      <div ref={panel} tabIndex={-1} className={css.panel + ' a-pop'} role="dialog" aria-label="Speak your thoughts">
        {step === 'key' && <><p className={css.keyed} role="status">{voice.message}</p><KeyField onSaved={keySaved} /></>}
        {step === 'listen' && (
          <>
            {!resend && <Meter />}
            <p className={css.say + (voice.message ? ' ' + css.told : '')} role="status">{voice.message ?? 'Start talking. Say everything, in any order.'}</p>
          </>
        )}
        {step === 'type' && (
          <>
            <div className={css.above}>
              <label htmlFor="say-it" role={voice.message ? 'alert' : undefined}>{voice.message ?? 'No mic here, so type it the way you’d say it'}</label>
              {voice.retry === 'record' && <button type="button" className={css.again} onClick={() => void record()}>Try again</button>}
            </div>
            <textarea id="say-it" className={css.text} dir="auto" rows={5} maxLength={MAX_TRANSCRIPT} value={voice.text} onChange={(e) => setSpoken(e.target.value)} placeholder="Everything on your mind, in any order" />
          </>
        )}
        {waiting && (
          <div className={css.wait} role="status">
            <div className={css.dots} aria-hidden="true">{DOTS.map((c, i) => <i key={c} className="a-hop" style={{ background: c, animationDelay: i * 0.12 + 's' }} />)}</div>
            {step === 'sort' ? 'Sorting your thoughts' : 'Writing down what you said'}
          </div>
        )}
        <div className={css.foot}>
          {(step === 'listen' || step === 'type') && !sprint && (
            <div role="group" aria-label="Where the thoughts go" className={css.places}>
              {PLACES.map(([to, label]) => <button key={to} type="button" aria-pressed={voice.to === to} onClick={() => setPlace(to)}>{label}</button>)}
            </div>
          )}
          <div className={css.acts}>
            <button type="button" className={css.cancel} onClick={cancelVoice}>Cancel</button>
            {(step === 'listen' || step === 'type') && <button type="button" className={css.go} disabled={step === 'listen' && !voice.ready && !resend} onClick={organize}>{resend ? 'Try again' : 'Organize'}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
