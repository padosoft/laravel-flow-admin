import { createContext, useContext } from 'react';

export interface StudioView {
  orientation: 'LR' | 'TB';
  readOnly: boolean;
}

export const StudioViewContext = createContext<StudioView>({ orientation: 'LR', readOnly: false });
export const useStudioView = (): StudioView => useContext(StudioViewContext);

/** Stable (ref) holder for the test-only render hook, so changing it never re-renders nodes. */
export const RenderHookContext = createContext<{ current: ((id: string) => void) | undefined }>({ current: undefined });
