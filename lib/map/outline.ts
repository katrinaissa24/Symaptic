import type { Shape } from './types';

export function outline(shape: Shape, w: number, h: number) {
  if (shape === 'Ellipse') return `M0 ${h / 2}A${w / 2} ${h / 2} 0 1 1 ${w} ${h / 2}A${w / 2} ${h / 2} 0 1 1 0 ${h / 2}Z`;
  if (shape === 'Hexagon') {
    const k = Math.min(20, w / 4);
    return `M${k} 0H${w - k}L${w} ${h / 2}L${w - k} ${h}H${k}L0 ${h / 2}Z`;
  }
  if (shape === 'Diamond') return `M${w / 2} 0L${w} ${h / 2}L${w / 2} ${h}L0 ${h / 2}Z`;
  if (shape === 'Underline') return `M0 ${h}H${w}`;
  if (shape === 'Text only') return '';
  const r = shape === 'Square' ? 0 : shape === 'Pill' ? h / 2 : 8;
  return `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
}
