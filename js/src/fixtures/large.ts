import type { GraphV2 } from '../types';

/** Deterministic chain-with-branches graph of `count` mockup nodes (performance story). */
export function largeGraph(count = 200): GraphV2 {
  const types = ['condizioni', 'richiesta.approva', 'attendi', 'ai.scrivi'];
  const nodes: GraphV2['nodes'] = [{ id: 'n0', type: 'richiesta.creata', config: {}, position: { x: 0, y: 0 } }];
  const connections: GraphV2['connections'] = [];
  for (let i = 1; i < count; i++) {
    nodes.push({ id: `n${i}`, type: types[i % types.length]!, config: {}, position: { x: (i % 20) * 280, y: Math.floor(i / 20) * 140 } });
    connections.push({ sourceNodeId: `n${i - 1}`, sourcePortKey: 'out', targetNodeId: `n${i}`, targetPortKey: 'in' });
  }

  return { schema_version: 1, kind: 'laravel-flow', metadata: {}, nodes, connections };
}
