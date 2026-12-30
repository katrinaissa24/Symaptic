/** 180 becomes "3:00". */
export const clock = (s: number) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

/** Reads a typed time into seconds: "5" is five minutes, "2:30" and ":45" work too. Null if it is not a time. */
export function readClock(text: string): number | null {
  const m = /^(\d{0,2})(?::([0-5]\d))?$/.exec(text.trim());
  return (m && Number(m[1]) * 60 + Number(m[2] ?? 0)) || null;
}
