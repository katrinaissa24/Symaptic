import { letters } from '@/lib/map/text';

const same = (t: string) => t.toLowerCase().replace(/[\s\p{P}]+/gu, ' ').trim();

/** Drops questions that are blank, too long for the field, or already asked. */
export function usable(questions: string[], asked: string[]) {
  const seen = new Set(asked.map(same));
  return questions.map((q) => q.trim()).filter((q) => {
    const k = same(q);
    if (!k || letters(q).length > 40 || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
