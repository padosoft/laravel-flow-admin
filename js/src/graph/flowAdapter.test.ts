import { describe, expect, it } from 'vitest';
import { catalogOf, graphOf, schema, wire } from '../test/builders';
import { edgeKey, toFlow } from './flowAdapter';

const cat = catalogOf(schema('act'));

describe('toFlow', () => {
  it('maps nodes and connections to xyflow elements', () => {
    const { nodes, edges } = toFlow(graphOf([['a', 'act'], ['b', 'act']], [wire('a', 'out', 'b', 'in')]), cat);
    expect(nodes[0]).toMatchObject({ id: 'a', type: 'studio', position: { x: 0, y: 0 } });
    expect(nodes[0]!.data.schema?.type).toBe('act');
    expect(edges[0]).toMatchObject({ id: 'a.out>b.in', source: 'a', sourceHandle: 'out', target: 'b', targetHandle: 'in' });
    expect(edgeKey(wire('a', 'out', 'b', 'in'))).toBe('a.out>b.in');
  });

  it('maps an unknown type to schema null and keeps the node', () => {
    const { nodes } = toFlow(graphOf([['x', 'gone.module']]), cat);
    expect(nodes).toHaveLength(1);
    expect(nodes[0]!.data.schema).toBeNull();
  });

  it('places null positions on a stable grid', () => {
    const g = graphOf([['a', 'act'], ['b', 'act']]);
    g.nodes = g.nodes.map((n) => ({ ...n, position: null }));
    const first = toFlow(g, cat).nodes.map((n) => n.position);
    expect(first[0]).not.toEqual(first[1]);
    expect(toFlow(g, cat).nodes.map((n) => n.position)).toEqual(first);
  });

  it('applies a run overlay to nodes and edges', () => {
    const g = graphOf([['a', 'act'], ['b', 'act']], [wire('a', 'out', 'b', 'in')]);
    const { nodes, edges } = toFlow(g, cat, {
      nodes: new Map([
        ['a', { status: 'succeeded', onPath: true }],
        ['b', { status: 'not_reached', onPath: false }],
      ]),
      edges: new Set(['a.out>b.in']),
    });
    expect(nodes[0]!.data).toMatchObject({ status: 'succeeded', onPath: true });
    expect(nodes[1]!.data).toMatchObject({ status: 'not_reached', onPath: false });
    expect(edges[0]!.data).toMatchObject({ onPath: true });
  });
});
