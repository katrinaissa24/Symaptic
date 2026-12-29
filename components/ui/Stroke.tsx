type Props = { d: string; size: number; box?: number; width?: number; dash?: string };

/** A line icon in the current text colour. */
export const Stroke = ({ d, size, box = size, width = 1.8, dash }: Props) => (
  <svg width={size} height={size} viewBox={`0 0 ${box} ${box}`} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash}>
    <path d={d} />
  </svg>
);
export const CROSS = 'M2 2L10 10M10 2L2 10';
