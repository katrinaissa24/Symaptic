import { remove } from '@/lib/map/edits';
import type { Item, MapFile } from '@/lib/map/types';

/** The one door for storage. A database version replaces BrowserRepository without touching the screens. */
export interface FileRepository {
  list(): Promise<MapFile[]>;
  get(id: string): Promise<MapFile | undefined>;
  /** Fails if the file could not be stored. */
  put(file: MapFile): Promise<void>;
  remove(id: string): Promise<void>;
  /** Tells about files changed in another tab. Returns a way to stop. */
  watch(changed: (file: MapFile) => void): () => void;
}

const SPOT = 'symaptic.map.';

/** Reads one stored file. Anything unreadable is skipped, never deleted. */
function read(raw: string | null): MapFile | undefined {
  if (!raw) return;
  try {
    const file = JSON.parse(raw) as MapFile;
    if (!file.id || !file.updatedAt || !Array.isArray(file.sprint?.quick) || !file.items.some((n) => n.id === 'root')) return;
    // A thought that was still blank when the page closed was never really made.
    const blanks = file.items.filter((n) => !n.text && n.id !== 'root');
    return blanks.length ? { ...file, items: blanks.reduce<Item[]>((list, n) => remove(list, n.id), file.items) } : file;
  } catch {}
}

/**
 * Keeps each map in this browser, one entry per file. Local storage writes at once,
 * so an edit made just before a reload is already safe.
 */
export class BrowserRepository implements FileRepository {
  async list() {
    try {
      return Object.keys(localStorage).filter((k) => k.startsWith(SPOT)).flatMap((k) => read(localStorage.getItem(k)) ?? []);
    } catch { return []; }
  }
  async get(id: string) {
    try { return read(localStorage.getItem(SPOT + id)); } catch { return undefined; }
  }
  async put(file: MapFile) { localStorage.setItem(SPOT + file.id, JSON.stringify(file)); }
  async remove(id: string) { try { localStorage.removeItem(SPOT + id); } catch {} }
  watch(changed: (file: MapFile) => void) {
    const on = (e: StorageEvent) => {
      const file = e.key?.startsWith(SPOT) ? read(e.newValue) : undefined;
      if (file) changed(file);
    };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }
}

export const repository: FileRepository = new BrowserRepository();
