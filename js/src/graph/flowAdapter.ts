import type { Edge, Node } from '@xyflow/react';
import { MarkerType } from '@xyflow/react';
import type { RunOverlay, OverlayStatus } from '../run/runOverlay';
import type { GraphConnectionV2, GraphNodeV2, GraphV2, NodeTypeSchema } from '../types';

export interface StudioNodeData {
  node: GraphNodeV2;
  schema: NodeTypeSchema | null;
  status?: OverlayStatus;
  onPath?: boolean;
  [k: string]: unknown;
}

export interface StudioEdgeData {
  onPath?: boolean;
  muted?: boolean;
  [k: string]: unknown;
}

export type StudioFlowNode = Node<StudioNodeData, 'studio'>;
export type StudioFlowEdge = Edge<StudioEdgeData>;

export const GRID = { columns: 4, dx: 300, dy: 160 } as const;

export const edgeKey = (c: GraphConnectionV2): string => `${c.sourceNodeId}.${c.sourcePortKey}>${c.targetNodeId}.${c.targetPortKey}`;

/** Stable fallback position for nodes saved without one. */
export function gridPosition(index: number): { x: number; y: number } {
  return { x: (index % GRID.columns) * GRID.dx, y: Math.floor(index / GRID.columns) * GRID.dy };
}

export function toFlowNode(node: GraphNodeV2, index: number, catalog: Map<string, NodeTypeSchema>, overlay?: RunOverlay): StudioFlowNode {
  const data: StudioNodeData = { node, schema: catalog.get(node.type) ?? null };
  const paint = overlay?.nodes.get(node.id);

  if (overlay) {
    data.status = paint?.status ?? 'not_reached';
    data.onPath = paint?.onPath ?? false;
  }

  return { id: node.id, type: 'studio', position: node.position ?? gridPosition(index), data };
}

export function toFlowEdge(c: GraphConnectionV2, overlay?: RunOverlay): StudioFlowEdge {
  const id = edgeKey(c);
  const onPath = overlay ? overlay.edges.has(id) : undefined;
  const animated = onPath === true && overlay?.nodes.get(c.targetNodeId)?.status === 'running';

  return {
    id,
    source: c.sourceNodeId,
    sourceHandle: c.sourcePortKey,
    target: c.targetNodeId,
    targetHandle: c.targetPortKey,
    type: 'smoothstep',
    markerEnd: { type: MarkerType.ArrowClosed },
    animated,
    className: overlay ? (onPath ? 'fs-edge fs-edge--path' : 'fs-edge fs-edge--muted') : 'fs-edge',
    data: overlay ? { onPath, muted: !onPath } : {},
  };
}

/** Pure mapping of the core graph to xyflow elements; unknown types keep `schema: null`. */
export function toFlow(g: GraphV2, catalog: Map<string, NodeTypeSchema>, overlay?: RunOverlay): { nodes: StudioFlowNode[]; edges: StudioFlowEdge[] } {
  return {
    nodes: g.nodes.map((n, i) => toFlowNode(n, i, catalog, overlay)),
    edges: g.connections.map((c) => toFlowEdge(c, overlay)),
  };
}
