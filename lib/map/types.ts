export type Shape = 'Rounded' | 'Square' | 'Pill' | 'Ellipse' | 'Hexagon' | 'Diamond' | 'Underline' | 'Text only';
export type Line = 'Curved' | 'Straight' | 'Elbow';
export type Dash = 'Solid' | 'Dashed' | 'Dotted';
export type Fat = 'Thin' | 'Thick';
export type Side = 1 | -1;
export type Point = { x: number; y: number };
export type Note = { id: string; text: string; at: string };

export type Item = {
  id: string; // 'root' is the file's first main topic
  parent: string | null; // null = main topic, or loose if free is true
  free?: true;
  text: string;
  x: number;
  y: number;
  side?: Side;
  color?: string;
  shape?: Shape;
  line?: Line;
  dash?: Dash;
  fat?: Fat;
  to?: string[];
  notes?: Note[];
};

export type Quick = { id: string; text: string };

export type MapFile = {
  id: string;
  createdAt: string;
  updatedAt: string;
  items: Item[];
  sprint: { quick: Quick[]; left: number; total?: number }; // total is the length the person chose, if any
};

export const MAX_TEXT = 90;
export const MAX_NOTE = 200;
export const SPRINT_SECONDS = 180;
export const newId = () => crypto.randomUUID();
