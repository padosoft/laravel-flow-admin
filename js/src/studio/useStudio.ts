import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { historyInit, historyPush, redo as redoH, undo as undoH, type History } from '../graph/history';
import { externalEditKey, isOtherGraph, sameGraph } from '../graph/sameGraph';
import type { GraphV2 } from '../types';

type State = History & {
  emitted: GraphV2;
  key: unknown;
  /** Graphs emitted and not yet seen again in `value` (bridge echoes still in flight). */
  pending: GraphV2[];
};

const PENDING_LIMIT = 50;

const fresh = (g: GraphV2, key: unknown): State => ({ ...historyInit(g), emitted: g, key, pending: [] });

export interface StudioHistoryOptions {
  /** Changing it restarts the history explicitly (e.g. another definition was opened). */
  historyKey?: unknown;
  /** The host may not echo every emitted graph back: ignore late echoes of graphs already superseded. */
  workingCopy?: boolean;
}

/**
 * Graph + undo history. Edits build on `latest` (the last emitted graph, so two
 * edits in one event never lose each other). A `value` coming from the host:
 * - equal to the current graph (same object or a structural copy) changes nothing;
 * - an edit of the same graph (e.g. a field changed in a host inspector) becomes
 *   one undoable step, so the history survives;
 * - a different graph (no node in common) or a new `historyKey` restarts it.
 */
export function useStudio(value: GraphV2, onChange: (g: GraphV2) => void, { historyKey, workingCopy = false }: StudioHistoryOptions = {}) {
  const [state, setState] = useState<State>(() => fresh(value, historyKey));
  const [seen, setSeen] = useState(value);
  const stateRef = useRef(state);
  const latest = useRef<GraphV2>(value);

  if (historyKey !== state.key) {
    setSeen(value);
    setState(fresh(value, historyKey));
  } else if (value !== seen) {
    setSeen(value);
    if (value !== state.present) {
      if (sameGraph(value, state.present)) {
        setState({ ...state, present: value, emitted: value, pending: [] });
      } else {
        const echo = workingCopy ? state.pending.findIndex((p) => sameGraph(p, value)) : -1;
        if (echo >= 0) {
          setState({ ...state, pending: state.pending.slice(echo + 1) });
        } else if (isOtherGraph(state.present, value)) {
          setState(fresh(value, historyKey));
        } else {
          setState({ ...historyPush(state, value, externalEditKey(state.present, value)), emitted: value, key: state.key, pending: [] });
        }
      }
    }
  }

  useLayoutEffect(() => {
    stateRef.current = state;
    latest.current = state.present;
  }, [state]);

  const onChangeRef = useRef(onChange);
  useLayoutEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const commit = useCallback((next: History, g: GraphV2) => {
    const prev = stateRef.current;
    const s: State = { ...next, emitted: g, key: prev.key, pending: [...prev.pending, g].slice(-PENDING_LIMIT) };
    stateRef.current = s;
    latest.current = g;
    setState(s);
    onChangeRef.current(g);
  }, []);

  const emit = useCallback((g: GraphV2, coalesceKey?: string) => commit(historyPush(stateRef.current, g, coalesceKey), g), [commit]);

  const undo = useCallback(() => {
    const h = undoH(stateRef.current);
    if (h !== stateRef.current) commit(h, h.present);
  }, [commit]);

  const redo = useCallback(() => {
    const h = redoH(stateRef.current);
    if (h !== stateRef.current) commit(h, h.present);
  }, [commit]);

  return { latest, present: state.present, emit, undo, redo, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}
