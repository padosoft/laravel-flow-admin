import { createContext, useContext } from 'react';

/** The port tapped first in two-tap connect mode. */
export interface ConnectFrom {
  nodeId: string;
  handleId: string | null;
  type: 'source' | 'target';
}

export interface StudioView {
  orientation: 'LR' | 'TB';
  readOnly: boolean;
  touch?: boolean;
  /** Set while a two-tap connection waits for its second tap. */
  connectFrom?: ConnectFrom | null;
}

export const StudioViewContext = createContext<StudioView>({ orientation: 'LR', readOnly: false });
export const useStudioView = (): StudioView => useContext(StudioViewContext);

/** Stable (ref) holder for the test-only render hook, so changing it never re-renders nodes. */
export const RenderHookContext = createContext<{ current: ((id: string) => void) | undefined }>({ current: undefined });
