export const ICONS: Record<string, string> = {
  Add: 'M12 5V19M5 12H19', Duplicate: 'M9 9H19V19H9ZM15 9V5H5V15H9', Delete: 'M5 7H19M10 7V4.5H14V7M7 7L8 19.5H16L17 7M10.5 10.5V16M13.5 10.5V16', Comment: 'M4.5 5.5H19.5V16H11L7 19.5V16H4.5Z',
  Shape: 'M4 13H12V20.5H4ZM12.5 10A4.5 4.5 0 1 1 16 11.4', Color: 'M12 3.5C15 7.5 17.5 10.3 17.5 14A5.5 5.5 0 0 1 6.5 14C6.5 10.3 9 7.5 12 3.5Z', Branch: 'M4 12H7C12 12 10 5.5 16 5.5H20M7 12C12 12 10 18.5 16 18.5H20', Tidy: 'M4 5.5H13M4 10H20M4 14.5H11M4 19H17',
  'Main topic': 'M4 8H20V16H4ZM12 4V8M12 16V20', Thought: 'M7 8H17A2.5 2.5 0 0 1 19.5 10.5V13.5A2.5 2.5 0 0 1 17 16H7A2.5 2.5 0 0 1 4.5 13.5V10.5A2.5 2.5 0 0 1 7 8Z', Text: 'M6 7V5H18V7M12 5V19M9.5 19H14.5',
  Speak: 'M12 4A2.8 2.8 0 0 1 14.8 6.8V11A2.8 2.8 0 0 1 9.2 11V6.8A2.8 2.8 0 0 1 12 4ZM5.5 11A6.5 6.5 0 0 0 18.5 11M12 17.5V20.5', 'Tidy all': 'M4 5.5H13M4 10H20M4 14.5H11M4 19H17', Fit: 'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15',
  Rounded: 'M7 7H17A3 3 0 0 1 20 10V14A3 3 0 0 1 17 17H7A3 3 0 0 1 4 14V10A3 3 0 0 1 7 7Z', Square: 'M4 7H20V17H4Z', Pill: 'M8.5 7H15.5A5 5 0 0 1 15.5 17H8.5A5 5 0 0 1 8.5 7Z', Ellipse: 'M3.5 12A8.5 5.8 0 1 1 20.5 12A8.5 5.8 0 1 1 3.5 12Z', Hexagon: 'M7 6.5H17L21 12L17 17.5H7L3 12Z',
  Diamond: 'M12 4.5L21 12L12 19.5L3 12Z', Underline: 'M8 13L12 5L16 13M9.3 10.5H14.7M4 18.5H20', 'Text only': 'M6 7V5H18V7M12 5V19M9.5 19H14.5',
  Curved: 'M3.5 17C12 17 12 7 20.5 7', Straight: 'M3.5 17L20.5 7', Elbow: 'M3.5 17H12V7H20.5', Solid: 'M3.5 12H20.5', Dashed: 'M3.5 12H20.5', Dotted: 'M3.5 12H20.5', Thin: 'M3.5 12H20.5', Thick: 'M3.5 10.5H20.5M3.5 12H20.5M3.5 13.5H20.5',
};

/** One slice of the wheel, as a clip path inside its 300px square. */
export function wedge(r0: number, r1: number, a0: number, a1: number, gap: number) {
  const at = (r: number, a: number) => (150 + Math.cos(a) * r).toFixed(1) + ' ' + (150 + Math.sin(a) * r).toFixed(1), p0 = gap / 2 / r0, p1 = gap / 2 / r1;
  return `path('M${at(r0, a0 + p0)} L${at(r1, a0 + p1)} A${r1} ${r1} 0 0 1 ${at(r1, a1 - p1)} L${at(r0, a1 - p0)} A${r0} ${r0} 0 0 0 ${at(r0, a0 + p0)} Z')`;
}
