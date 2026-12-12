import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { historyInit, historyPush, redo as redoH, undo as undoH, type History } from '../graph/history';
import type { GraphV2 } from '../types';

type State = History & { emitted: GraphV2 };

/**
 * Controlled graph + undo history. Edits build on `latest` (the last emitted
 * graph, so two edits in one event never lose each other); a `value` that is
 * not the last emitted graph restarts the history.
 */
export function useStudio(value: GraphV2, onChange: (g: GraphV2) => void) {
  const [state, setState] = useState<State>(() => ({ ...historyInit(value), emitted: value }));
  const [seen, setSeen] = useState(value);
  const stateRef = useRef(state);
  const latest = useRef<GraphV2>(value);

  if (value !== seen) {
    setSeen(value);
    if (value !== state.emitted) setState({ ...historyInit(value), emitted: value });
  }

  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);

  useLayoutEffect(() => {
    latest.current = value;
  }, [value]);

  const commit = useCallback(
    (next: History, g: GraphV2) => {
      const s: State = { ...next, emitted: g };
      stateRef.current = s;
      latest.current = g;
      setState(s);
      onChange(g);
    },
    [onChange],
  );

  const emit = useCallback((g: GraphV2, coalesceKey?: string) => commit(historyPush(stateRef.current, g, coalesceKey), g), [commit]);

  const undo = useCallback(() => {
    const h = undoH(stateRef.current);
    if (h !== stateRef.current) commit(h, h.present);
  }, [commit]);

  const redo = useCallback(() => {
    const h = redoH(stateRef.current);
    if (h !== stateRef.current) commit(h, h.present);
  }, [commit]);

  return { latest, emit, undo, redo, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}
