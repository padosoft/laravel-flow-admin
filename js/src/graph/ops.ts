import type { GraphConnectionV2, GraphV2, NodeTypeSchema } from '../types';
import { generateNodeId } from './ids';
import { inputPortKeys, outputPortKeys } from './ports';

type Position = { x: number; y: number };

/** Pure: returns a new graph with one more node. */
export function addNode(g: GraphV2, type: string, position: Position, config: Record<string, unknown> = {}): { graph: GraphV2; id: string } {
  const id = generateNodeId(type);

  return { graph: { ...g, nodes: [...g.nodes, { id, type, config, position }] }, id };
}

/** Pure: removes nodes and every wire attached to them. */
export function removeNodes(g: GraphV2, ids: string[]): GraphV2 {
  const gone = new Set(ids);

  return {
    ...g,
    nodes: g.nodes.filter((n) => !gone.has(n.id)),
    connections: g.connections.filter((c) => !gone.has(c.sourceNodeId) && !gone.has(c.targetNodeId)),
  };
}

export function moveNode(g: GraphV2, id: string, position: Position): GraphV2 {
  return { ...g, nodes: g.nodes.map((n) => (n.id === id ? { ...n, position } : n)) };
}

export function updateConfig(g: GraphV2, id: string, config: Record<string, unknown>): GraphV2 {
  return { ...g, nodes: g.nodes.map((n) => (n.id === id ? { ...n, config } : n)) };
}

export type ConnectError = 'self_loop' | 'duplicate' | 'unknown_port' | 'output_taken';

const sameWire = (a: GraphConnectionV2, b: GraphConnectionV2): boolean =>
  a.sourceNodeId === b.sourceNodeId && a.sourcePortKey === b.sourcePortKey && a.targetNodeId === b.targetNodeId && a.targetPortKey === b.targetPortKey;

/**
 * Pure: adds a wire if it respects the Studio rules — one wire per output
 * (fan-out goes through a `flow` node), inputs accept many wires (merge),
 * no duplicates, no self loops, only declared ports. The server's 422 stays
 * the authority for anything the core rejects beyond this.
 */
export function connect(g: GraphV2, c: GraphConnectionV2, catalog: Map<string, NodeTypeSchema>): { graph: GraphV2 } | { error: ConnectError } {
  if (c.sourceNodeId === c.targetNodeId) {
    return { error: 'self_loop' };
  }

  const source = g.nodes.find((n) => n.id === c.sourceNodeId);
  const target = g.nodes.find((n) => n.id === c.targetNodeId);
  const sourceSchema = source ? catalog.get(source.type) : undefined;
  const targetSchema = target ? catalog.get(target.type) : undefined;

  if (!sourceSchema || !targetSchema || !outputPortKeys(sourceSchema).includes(c.sourcePortKey) || !inputPortKeys(targetSchema).includes(c.targetPortKey)) {
    return { error: 'unknown_port' };
  }

  if (g.connections.some((w) => sameWire(w, c))) {
    return { error: 'duplicate' };
  }

  if (g.connections.some((w) => w.sourceNodeId === c.sourceNodeId && w.sourcePortKey === c.sourcePortKey)) {
    return { error: 'output_taken' };
  }

  return { graph: { ...g, connections: [...g.connections, { ...c }] } };
}

export function disconnect(g: GraphV2, c: GraphConnectionV2): GraphV2 {
  return { ...g, connections: g.connections.filter((w) => !sameWire(w, c)) };
}
