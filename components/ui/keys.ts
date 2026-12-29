import { useEffect, type RefObject } from 'react';
import { duplicateItem, removeItem, rename, useApp } from '@/lib/store/files';

/** Keys that mean the same on a thought and on a list row. Returns true if one was used. */
export function thoughtKey(e: React.KeyboardEvent, id: string) {
  if (e.key === 'Delete' || e.key === 'Backspace') removeItem(id);
  else if (e.key === 'F2') rename(id);
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') duplicateItem(id);
  else return false;
  e.preventDefault();
  return true;
}

/** Puts keyboard focus on a thought when the store asks: after typing, deleting, or closing a panel. */
export function useThoughtFocus(area: RefObject<HTMLElement | null>) {
  const focus = useApp((s) => s.focus);
  useEffect(() => {
    if (!focus || useApp.getState().editing) return;
    area.current?.querySelector<HTMLElement>(`[data-thought="${CSS.escape(focus.id)}"]`)?.focus({ preventScroll: true });
  }, [focus, area]);
}
