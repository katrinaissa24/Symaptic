const splitter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
export const letters = (text: string) => Array.from(splitter.segment(text), (s) => s.segment);

/** Cut by whole characters, on a word break when there is one. */
export function cut(text: string, max: number) {
  const all = letters(text);
  if (all.length <= max) return text;
  const head = all.slice(0, max).join('');
  if (/^\s/.test(all[max])) return head.trimEnd();
  const back = head.replace(/\s+\S*$/, '');
  return (back || head).trimEnd();
}

/** Letter spacing breaks Arabic's joined letters, so it is left off for Arabic text. */
export const track = (text: string, spacing: string) =>
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text) ? 'normal' : spacing;

export const count = (n: number) => n + (n === 1 ? ' thought' : ' thoughts');
