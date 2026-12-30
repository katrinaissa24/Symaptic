import type { Point } from '@/lib/map/types';

/** What the store may ask of the board while Map is on screen. */
export type BoardHandle = { bubble(id: string): void; reveal(at: Point): void; fit(now?: boolean): void };
export const board: { current: BoardHandle | null } = { current: null };

/** Where a thought starts from when the board first draws it, and how long it waits. */
export type Arrival = { wait: number; from?: Point };
export const arrivals = new Map<string, Arrival>();

// Asked on every frame, so the query is made once. It keeps itself up to date.
const reduced = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)');
export const calm = () => !!reduced?.matches;
