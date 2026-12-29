'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { callAi } from '@/lib/ai/client';
import { AiError } from '@/lib/ai/errors';
import { Checked } from '@/lib/ai/schema';
import { useSettings } from '@/lib/store/settings';
import css from './settings.module.css';

/** The AI key form. A key is saved only after it has been checked. */
export function KeyField({ stacked, onSaved }: { stacked?: boolean; onSaved?: () => void }) {
  const [typed, setTyped] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const id = useId();

  useEffect(() => {
    field.current?.focus({ preventScroll: true });
    return () => request.current?.abort();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const key = typed.trim();
    if (!key || checking) return;
    const mine = (request.current = new AbortController());
    setChecking(true);
    setError('');
    try {
      await callAi('check', null, Checked, mine.signal, key);
      useSettings.getState().save(key);
      onSaved?.();
    } catch (err) {
      if (mine.signal.aborted) return;
      setChecking(false);
      setError(err instanceof AiError && err.code === 'bad_key' ? 'That key didn’t work. Check it and try again.' : 'Couldn’t check the key. Try again in a moment.');
      field.current?.focus();
    }
  }

  return (
    <form className={css.key} onSubmit={save}>
      <label htmlFor={id}>AI key</label>
      <div className={stacked ? css.stack + ' ' + css.row : css.row}>
        <input
          ref={field} id={id} className={css.field} type="password" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Paste your OpenAI key"
          autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} aria-invalid={!!error} aria-describedby={error ? id + 'e' : undefined}
        />
        <button type="submit" className={css.save} disabled={checking}>{checking ? 'Checking' : 'Save'}</button>
      </div>
      <div role="alert">{error && <p id={id + 'e'} className={css.error}>{error}</p>}</div>
      <p className={css.note}>
        Turns your speech into a map and helps when you’re stuck. Kept in this browser only.{' '}
        <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer">Get a key</a>
      </p>
    </form>
  );
}
