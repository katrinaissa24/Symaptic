import { create } from 'zustand';
import { setMeasuringFont } from './measure';

/** 0 until the fonts are ready. Goes up when another font arrives, because sizes change. */
export const useFonts = create<{ version: number }>()(() => ({ version: 0 }));

export const fontFamily = (name: '--body' | '--head') => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

let started = false;
export async function startFonts() {
  if (started) return;
  started = true;
  const family = fontFamily('--body');
  const ready = () => {
    setMeasuringFont(family);
    useFonts.setState((s) => ({ version: s.version + 1 }));
  };
  await Promise.allSettled(['500', '600'].map((w) => document.fonts.load(`${w} 16px ${family}`)));
  await document.fonts.ready;
  ready();
  document.fonts.addEventListener('loadingdone', ready);
}
