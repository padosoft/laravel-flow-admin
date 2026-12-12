import type { NodeStatus } from '../types';

export type OverlayStatus = NodeStatus | 'not_reached';

/** What the canvas paints for a run: per-node status and path edges (key `${s}.${sp}>${t}.${tp}`). */
export interface RunOverlay {
  nodes: Map<string, { status: OverlayStatus; onPath: boolean }>;
  edges: Set<string>;
}
