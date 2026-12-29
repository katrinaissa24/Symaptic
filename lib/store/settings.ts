import { create } from 'zustand';

const SPOT = 'symaptic.ai.key';

type Settings = { key: string | null; load(): void; save(key: string): void; forget(): void };

/** The person's own AI key. It stays in this browser, and in memory if the browser refuses to store it. */
export const useSettings = create<Settings>()((set) => ({
  key: null,
  load: () => {
    try {
      const key = localStorage.getItem(SPOT);
      if (key) set({ key });
    } catch {}
  },
  save: (key) => {
    set({ key });
    try { localStorage.setItem(SPOT, key); } catch {}
  },
  forget: () => {
    set({ key: null });
    try { localStorage.removeItem(SPOT); } catch {}
  },
}));
