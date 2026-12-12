import type { GraphV2 } from '../types';

export interface History {
  past: GraphV2[];
  present: GraphV2;
  future: GraphV2[];
  /** Coalescing key of the last push; consecutive pushes with the same key are one step. */
  lastKey?: string | undefined;
}

export const HISTORY_LIMIT = 100;

export function historyInit(g: GraphV2): History {
  return { past: [], present: g, future: [] };
}

export function historyPush(h: History, g: GraphV2, coalesceKey?: string): History {
  if (coalesceKey !== undefined && coalesceKey === h.lastKey) {
    return { ...h, present: g, future: [] };
  }

  const past = [...h.past, h.present];

  return { past: past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past, present: g, future: [], lastKey: coalesceKey };
}

export function undo(h: History): History {
  const previous = h.past[h.past.length - 1];

  if (previous === undefined) {
    return h;
  }

  return { past: h.past.slice(0, -1), present: previous, future: [h.present, ...h.future] };
}

export function redo(h: History): History {
  const [next, ...rest] = h.future;

  if (next === undefined) {
    return h;
  }

  return { past: [...h.past, h.present], present: next, future: rest };
}
