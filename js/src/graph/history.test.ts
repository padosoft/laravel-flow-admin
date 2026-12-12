import { describe, expect, it } from 'vitest';
import { emptyGraph } from '../test/builders';
import type { GraphV2 } from '../types';
import { historyInit, historyPush, redo, undo } from './history';

const g = (n: number): GraphV2 => ({ ...emptyGraph(), metadata: { n } });

describe('history', () => {
  it('undo and redo move between snapshots', () => {
    const [g0, g1, g2] = [g(0), g(1), g(2)];
    let h = historyPush(historyPush(historyInit(g0), g1), g2);
    h = undo(h);
    expect(h.present).toBe(g1);
    h = undo(h);
    expect(h.present).toBe(g0);
    expect(undo(h)).toBe(h);
    expect(redo(redo(h)).present).toBe(g2);
  });

  it('coalesces drags with the same key', () => {
    const [g0, g1, g2] = [g(0), g(1), g(2)];
    let h = historyInit(g0);
    h = historyPush(h, g1, 'move:a');
    h = historyPush(h, g2, 'move:a');
    expect(h.past).toHaveLength(1);
    expect(h.present).toBe(g2);
    expect(undo(h).present).toBe(g0);
  });

  it('a different key is a new step', () => {
    let h = historyPush(historyInit(g(0)), g(1), 'move:a');
    h = historyPush(h, g(2), 'move:b');
    expect(h.past).toHaveLength(2);
  });

  it('caps at 100 steps', () => {
    let h = historyInit(g(0));
    for (let i = 1; i <= 150; i++) h = historyPush(h, g(i));
    expect(h.past).toHaveLength(100);
    expect(h.past[0]!.metadata).toEqual({ n: 50 });
  });

  it('a new push clears redo', () => {
    let h = historyPush(historyInit(g(0)), g(1));
    h = undo(h);
    expect(h.future).toHaveLength(1);
    h = historyPush(h, g(2));
    expect(h.future).toHaveLength(0);
    expect(redo(h)).toBe(h);
  });

  it('undo breaks coalescing', () => {
    let h = historyPush(historyInit(g(0)), g(1), 'move:a');
    h = undo(h);
    h = historyPush(h, g(2), 'move:a');
    expect(h.past).toHaveLength(1);
    expect(h.past[0]!.metadata).toEqual({ n: 0 });
  });
});
