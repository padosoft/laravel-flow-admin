import ELK, { type ElkExtendedEdge, type ElkNode, type ElkPort } from 'elkjs/lib/elk.bundled.js';
import type { GraphV2, NodeTypeSchema } from '../types';

export const NODE_WIDTH = 240;
export const NODE_HEIGHT = 84;

const elk = new ELK();

/**
 * Lays the graph out with ELK `layered` and returns a new graph where only
 * node positions changed. Output ports follow the catalog order when a
 * catalog is given (so "Yes / No / Undecided" leave in the declared order),
 * otherwise the order in which they first appear among the connections.
 */
export async function layoutGraph(g: GraphV2, orientation: 'LR' | 'TB' = 'LR', catalog?: Map<string, NodeTypeSchema>): Promise<GraphV2> {
  if (g.nodes.length === 0) return g;

  const lr = orientation === 'LR';
  const ports = new Map<string, { inputs: string[]; outputs: string[] }>();

  for (const n of g.nodes) {
    const schema = catalog?.get(n.type);
    ports.set(n.id, { inputs: schema ? schema.inputs.map((p) => p.id) : [], outputs: schema ? schema.outputs.map((p) => p.id) : [] });
  }

  for (const c of g.connections) {
    const s = ports.get(c.sourceNodeId);
    const t = ports.get(c.targetNodeId);
    if (s && !s.outputs.includes(c.sourcePortKey)) s.outputs.push(c.sourcePortKey);
    if (t && !t.inputs.includes(c.targetPortKey)) t.inputs.push(c.targetPortKey);
  }

  const portId = (node: string, side: 'in' | 'out', key: string) => `${node}\u0000${side}\u0000${key}`;

  const children: ElkNode[] = g.nodes.map((n) => {
    const p = ports.get(n.id) ?? { inputs: [], outputs: [] };
    const elkPorts: ElkPort[] = [
      ...p.inputs.map((key, i) => ({
        id: portId(n.id, 'in', key),
        width: 1,
        height: 1,
        layoutOptions: { 'org.eclipse.elk.port.side': lr ? 'WEST' : 'NORTH', 'org.eclipse.elk.port.index': String(i) },
      })),
      ...p.outputs.map((key, i) => ({
        id: portId(n.id, 'out', key),
        width: 1,
        height: 1,
        // ELK numbers EAST ports top-down and SOUTH ports right-to-left.
        layoutOptions: { 'org.eclipse.elk.port.side': lr ? 'EAST' : 'SOUTH', 'org.eclipse.elk.port.index': String(lr ? i : p.outputs.length - 1 - i) },
      })),
    ];

    return { id: n.id, width: NODE_WIDTH, height: NODE_HEIGHT, ports: elkPorts, layoutOptions: { 'org.eclipse.elk.portConstraints': 'FIXED_ORDER' } };
  });

  const known = new Set(g.nodes.map((n) => n.id));
  const edges: ElkExtendedEdge[] = g.connections
    .filter((c) => known.has(c.sourceNodeId) && known.has(c.targetNodeId))
    .map((c, i) => ({ id: `e${i}`, sources: [portId(c.sourceNodeId, 'out', c.sourcePortKey)], targets: [portId(c.targetNodeId, 'in', c.targetPortKey)] }));

  const result = await elk.layout({
    id: 'root',
    layoutOptions: {
      'org.eclipse.elk.algorithm': 'layered',
      'org.eclipse.elk.direction': lr ? 'RIGHT' : 'DOWN',
      'org.eclipse.elk.spacing.nodeNode': '48',
      'org.eclipse.elk.layered.spacing.nodeNodeBetweenLayers': '80',
      'org.eclipse.elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
      'org.eclipse.elk.randomSeed': '1',
    },
    children,
    edges,
  });

  const placed = new Map((result.children ?? []).map((c) => [c.id, { x: Math.round(c.x ?? 0), y: Math.round(c.y ?? 0) }]));

  return { ...g, nodes: g.nodes.map((n) => ({ ...n, position: placed.get(n.id) ?? n.position })) };
}

/** Contract signature: auto-layout left-to-right (default) or top-to-bottom. */
export function autoLayout(g: GraphV2, orientation: 'LR' | 'TB' = 'LR'): Promise<GraphV2> {
  return layoutGraph(g, orientation);
}
