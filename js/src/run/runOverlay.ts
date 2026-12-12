import type { GraphConnectionV2, NodeStatus, RunView } from '../types';

export type OverlayStatus = NodeStatus | 'not_reached';

/** What the canvas paints for a run: per-node status and path edges (key `${s}.${sp}>${t}.${tp}`). */
export interface RunOverlay {
  nodes: Map<string, { status: OverlayStatus; onPath: boolean }>;
  edges: Set<string>;
}

const keyOf = (c: GraphConnectionV2): string => `${c.sourceNodeId}.${c.sourcePortKey}>${c.targetNodeId}.${c.targetPortKey}`;

/**
 * Status of every node of the run graph plus the wires on the executed path.
 * A node that never ran and is off the path is `not_reached`. Path wires come
 * from `pathConnections` when the server sends them, otherwise from wires
 * whose ends are both on the path in execution order.
 */
export function buildRunOverlay(run: RunView): RunOverlay {
  const order = new Map(run.path.map((id, i) => [id, i]));
  const byId = new Map(run.nodes.map((n) => [n.id, n]));
  const ids = run.graph ? run.graph.nodes.map((n) => n.id) : run.nodes.map((n) => n.id);
  const nodes: RunOverlay['nodes'] = new Map();

  for (const id of ids) {
    const onPath = order.has(id);
    const status = byId.get(id)?.status ?? 'pending';
    nodes.set(id, { status: !onPath && status === 'pending' ? 'not_reached' : status, onPath });
  }

  const wires = run.pathConnections ?? (run.graph?.connections ?? []).filter((c) => {
    const s = order.get(c.sourceNodeId);
    const t = order.get(c.targetNodeId);
    return s !== undefined && t !== undefined && t > s;
  });

  return { nodes, edges: new Set(wires.map(keyOf)) };
}
