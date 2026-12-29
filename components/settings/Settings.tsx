'use client';
import { useEffect, useRef, useState } from 'react';
import { useSettings } from '@/lib/store/settings';
import { KeyField } from './KeyField';
import css from './settings.module.css';

export function Settings() {
  const [open, setOpen] = useState(false);
  const { key, forget } = useSettings();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open && !panel.current?.contains(document.activeElement)) panel.current?.focus(); }, [open, key]);

  const close = () => { setOpen(false); button.current?.focus(); };

  return (
    <div className={css.wrap} onKeyDown={(e) => { if (e.key === 'Escape' && open) close(); }}>
      <button ref={button} type="button" className={css.who} aria-label="Settings" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className={css.disc} aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-2.8 1.17V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-2.8-1.17l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 3.09 14H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.17-2.8l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 2.8 1.17l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 20.91 10H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </span>
      </button>
      {open && (
        <>
          <div className={css.behind} onClick={close} />
          <div ref={panel} tabIndex={-1} className={css.panel + ' a-pop'} role="dialog" aria-label="Settings" style={{ outline: 'none' }}>
            <h2 className={css.title}>Settings</h2>
            {key ? (
              <div className={css.key}>
                AI key
                <div className={css.on}>
                  <strong>Connected <span>…{key.slice(-4)}</span></strong>
                  <button type="button" className={css.remove} onClick={forget}>Remove</button>
                </div>
              </div>
            ) : <KeyField stacked />}
          </div>
        </>
      )}
    </div>
  );
}
