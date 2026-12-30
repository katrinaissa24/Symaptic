import { describe, expect, it } from 'vitest';
import { clock, readClock } from '@/lib/map/clock';
import { HUES, INK, style, tone } from '@/lib/map/colour';
import { when } from '@/lib/map/dates';
import * as edits from '@/lib/map/edits';
import { arrange, arrangeAll } from '@/lib/map/layout';
import { measure } from '@/lib/map/measure';
import { colorFor, sideFor, spawn } from '@/lib/map/placement';
import { cut, letters, track } from '@/lib/map/text';
import { depth, find, outlineOrder, under } from '@/lib/map/tree';
import type { Item } from '@/lib/map/types';
import { big, sample } from '@/lib/test/samples';
import { overlaps, sound } from './helpers';

const loose = (id: string, x: number, y: number): Item => ({ id, parent: null, free: true, text: id, x, y });

it('reads a typed time, and shows it back', () => {
  expect(['5', '2:30', ':45', '0:05', '99:59', ' 3 '].map(readClock)).toEqual([300, 150, 45, 5, 5999, 180]);
  expect(['', ':', '0', '0:00', '2:75', '1:5', '100', 'abc'].map(readClock)).toEqual(Array(8).fill(null));
  expect([300, 150, 5].map(clock)).toEqual(['5:00', '2:30', '0:05']);
});

describe('layout', () => {
  it('arranges without overlaps and keeps the chosen thought in place', () => {
    for (const items of [sample(), big(12, 12)]) {
      expect(overlaps(items)).toEqual([]);
      const moved = edits.move(items, 'b1', 37, -90), next = arrange(moved, 'b1');
      expect(find(next, 'b1')).toEqual(find(moved, 'b1'));
      expect(find(arrange(moved, 'root'), 'root')).toMatchObject({ x: 0, y: 0 });
    }
  });
  it('tidies every tree apart from the others', () => {
    const second: Item[] = [{ id: 'm2', parent: null, text: 'Second', x: 40, y: 20 }, { id: 'k', parent: 'm2', text: 'Kid', side: 1, x: 0, y: 0 }, loose('free', 10, 10)];
    expect(overlaps(arrangeAll([...sample(), ...second]))).toEqual([]);
  });
  it('spawn overlaps nothing and never moves an existing thought', () => {
    let items = sample();
    for (let i = 0; i < 60; i++) {
      const before = items, parent = items[i % items.length].id;
      items = [...items, spawn(items, parent, 'New thought number ' + i)];
      expect(items.slice(0, -1)).toEqual(before);
    }
    expect(overlaps(items)).toEqual([]);
    sound(items);
  });
  it('picks the emptier side and the least used colour', () => {
    const items = sample();
    expect(sideFor(items)).toBe(1);
    expect(sideFor([...items, spawn(items, 'root', 'x')])).toBe(-1);
    expect(colorFor(items)).toBe(HUES[4]);
  });
});

describe('edits', () => {
  it('deletes everything under a thought and the arrows into it', () => {
    const items = edits.connect(sample(), 'b0', 'b1_0'), next = edits.remove(items, 'b1');
    expect(next).toHaveLength(items.length - 3);
    expect(find(next, 'b0')).not.toHaveProperty('to');
    sound(next);
    expect(edits.remove(items, 'root')).toBe(items);
  });
  it('duplicates a branch, its inner arrows only, and no comments', () => {
    let items = edits.connect(edits.connect(sample(), 'b0_0', 'b0_1'), 'b0_0', 'b1');
    items = edits.patch(items, 'b0', { notes: [{ id: 'n', text: 'hi', at: '' }] });
    const out = edits.duplicate(items, 'b0')!;
    expect(out.copy).toHaveLength(4);
    expect(out.copy[0]).not.toHaveProperty('notes');
    expect(out.copy[1].to).toEqual([out.copy[2].id]);
    expect(overlaps(out.items)).toEqual([]);
    sound(out.items);
    expect(edits.duplicate(items, 'root')).toBeNull();
  });
  it('joins a loose thought, draws and removes arrows, and never makes a loop', () => {
    let items = [...sample(), loose('a', 900, 0), { ...loose('b', 1100, 0) }];
    items = edits.connect(items, 'a', 'b');
    expect(find(items, 'b')).toMatchObject({ parent: 'a', side: 1 });
    expect(find(items, 'b')).not.toHaveProperty('free');
    items = edits.connect(items, 'b', 'a'); // a leads back to b, so an arrow
    expect(find(items, 'a')!.parent).toBeNull();
    expect(find(items, 'b')!.to).toEqual(['a']);
    sound(items);
    items = edits.connect(items, 'b', 'a');
    expect(find(items, 'b')).not.toHaveProperty('to');
    expect(edits.connect(items, 'b', 'b')).toBe(items);
  });
  it('moves one thought, or a whole tree from a main topic', () => {
    const items = sample(), changed = (next: Item[]) => next.filter((n, i) => n !== items[i]).map((n) => n.id);
    expect(changed(edits.move(items, 'b0', 5, 5))).toEqual(['b0']);
    expect(changed(edits.move(items, 'root', 5, 5))).toHaveLength(items.length);
  });
  it('puts the sprint on one branch and moves nothing else', () => {
    const items = sample(), out = edits.sprintToMap(items, ['a', 'b', 'c'].map((t) => ({ id: t, text: t })));
    expect(out.items.slice(0, items.length)).toEqual(items);
    expect(out.hub).toMatchObject({ text: 'From the sprint', parent: 'root' });
    expect(under(out.items, out.hub.id).size).toBe(4);
    expect(overlaps(out.items)).toEqual([]);
  });
});

describe('looks', () => {
  it('inherits colour, except from a main topic', () => {
    const items = edits.patch(sample(), 'root', { color: '#C35544' });
    expect(tone(items, find(items, 'b0_0')!)).toBe(HUES[0]);
    expect(tone(items, find(items, 'root')!)).toBe('#C35544');
    const plain = edits.patch(items, 'b0', { color: undefined });
    expect(tone(plain, find(plain, 'b0_0')!)).toBe(HUES[0]);
    expect(tone(sample(), sample()[0])).toBe(INK);
  });
  it('sets a branch style and clears it below', () => {
    const items = edits.setBranch(edits.setBranch(sample(), 'b0_0', 'line', 'Elbow'), 'b0', 'line', 'Straight');
    expect(find(items, 'b0_0')).not.toHaveProperty('line');
    expect(style(items, find(items, 'b0_0')!, 'line', 'Curved')).toBe('Straight');
    expect(style(items, find(items, 'b1_0')!, 'line', 'Curved')).toBe('Curved');
  });
  it('counts depth, with loose thoughts at 1', () => {
    const items = [...sample(), loose('a', 0, 0)];
    expect(['root', 'b0', 'b0_0', 'a'].map((id) => depth(items, find(items, id)!))).toEqual([0, 1, 2, 1]);
    expect(outlineOrder(items).map((n) => n.id).slice(0, 5)).toEqual(['root', 'b0', 'b0_0', 'b0_1', 'b0_2']);
  });
  it('gives one very long word enough lines', () => {
    expect(measure('x'.repeat(90), 15, 500, 240, 14).rows).toBeGreaterThan(2);
  });
});

describe('words', () => {
  it('cuts by whole characters, on a word break', () => {
    expect(cut('one two three', 9)).toBe('one two');
    expect(cut('one two three', 7)).toBe('one two');
    expect(cut('short', 90)).toBe('short');
    const arabic = 'فِكْرَةٌ '.repeat(30).trim(), out = cut(arabic, 90);
    expect(letters(out).length).toBeLessThanOrEqual(90);
    expect(arabic.startsWith(out)).toBe(true);
    expect(out.endsWith('فِكْرَةٌ')).toBe(true);
    expect(letters(cut('👩‍👩‍👧‍👦'.repeat(100), 90))).toHaveLength(90);
  });
  it('never spaces out Arabic letters', () => {
    expect(track('hello', '-1px')).toBe('-1px');
    expect(track('hello مرحبا', '-1px')).toBe('normal');
  });
  it('shows dates', () => {
    const now = new Date(2026, 11, 30, 12, 0, 0), at = (...a: [number, number, number, number, number]) => when(new Date(...a).toISOString(), now);
    expect(when(new Date(now.getTime() - 59_000).toISOString(), now)).toBe('Just now');
    expect(at(2026, 11, 30, 0, 1)).toBe('Today');
    expect(at(2026, 11, 29, 23, 59)).toBe('Yesterday');
    expect(at(2026, 11, 24, 9, 0)).toBe('24 Dec');
    expect(at(2025, 11, 24, 9, 0)).toBe('24 Dec 2025');
  });
});
