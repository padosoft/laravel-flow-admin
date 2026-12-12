import type { GraphConnectionV2, GraphV2, NodeTypeSchema } from '../types';

export const emptyGraph = (): GraphV2 => ({ schema_version: 1, kind: 'laravel-flow', metadata: {}, nodes: [], connections: [] });

export const schema = (type: string, over: Partial<NodeTypeSchema> = {}): NodeTypeSchema => ({
  type,
  category: 'action',
  label: type,
  description: '',
  icon: 'bolt',
  inputs: [{ id: 'in', label: 'In' }],
  outputs: [{ id: 'out', label: 'Out' }],
  configSchema: { type: 'object' },
  ...over,
});

export const wire = (s: string, sp: string, t: string, tp: string): GraphConnectionV2 => ({
  sourceNodeId: s,
  sourcePortKey: sp,
  targetNodeId: t,
  targetPortKey: tp,
});

export const graphOf = (nodes: [string, string][], connections: GraphConnectionV2[] = []): GraphV2 => ({
  ...emptyGraph(),
  nodes: nodes.map(([id, type], i) => ({ id, type, config: {}, position: { x: i * 300, y: 0 } })),
  connections,
});

export const catalogOf = (...schemas: NodeTypeSchema[]): Map<string, NodeTypeSchema> => new Map(schemas.map((s) => [s.type, s]));
