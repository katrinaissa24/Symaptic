'use client';
import { useEffect } from 'react';
import { followOtherTabs, hasUnsaved, rereadFiles, settleWork, useApp } from '@/lib/store/files';

/** Maps are saved as they change. This covers the moments around closing, reloading and other tabs. */
export function LeaveGuard() {
  useEffect(() => {
    // Only when the browser refused to save, for example because its storage is full.
    const ask = (e: BeforeUnloadEvent) => { if (hasUnsaved(useApp.getState())) e.preventDefault(); };
    // Back and Forward can bring back a page that slept through changes made in another tab.
    const back = (e: PageTransitionEvent) => { if (e.persisted) void rereadFiles(); };
    window.addEventListener('beforeunload', ask);
    window.addEventListener('pagehide', settleWork);
    window.addEventListener('pageshow', back);
    const stop = followOtherTabs();
    return () => {
      window.removeEventListener('beforeunload', ask);
      window.removeEventListener('pagehide', settleWork);
      window.removeEventListener('pageshow', back);
      stop();
    };
  }, []);
  return null;
}
