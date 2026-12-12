import { describe, expect, it } from 'vitest';
import { catalogOf, emptyGraph, graphOf, schema, wire } from '../test/builders';
import { generateNodeId } from './ids';
import { addNode, connect, disconnect, moveNode, removeNodes, updateConfig } from './ops';
import { inputPortKeys, outputPortKeys } from './ports';

const cat = catalogOf(
  schema('ai.decide', { category: 'ai', outputs: [{ id: 'si', label: 'Yes' }, { id: 'no', label: 'No' }] }),
  schema('act'),
  schema('merge', { inputs: [{ id: 'left', label: 'L' }, { id: 'right', label: 'R' }] }),
);

describe('ids and ports', () => {
  it('generateNodeId prefixes the type and is unique', () => {
    const a = generateNodeId('ai.decide');
    expect(a.startsWith('ai.decide-')).toBe(true);
    expect(generateNodeId('ai.decide')).not.toBe(a);
  });

  it('port keys come from the declared ids', () => {
    expect(inputPortKeys(cat.get('merge')!)).toEqual(['left', 'right']);
    expect(outputPortKeys(cat.get('ai.decide')!)).toEqual(['si', 'no']);
  });
});

describe('graph ops', () => {
  it('addNode does not mutate input and returns the new id', () => {
    const g = emptyGraph();
    const { graph, id } = addNode(g, 'ai.decide', { x: 1, y: 2 }, { prompt: 'p' });
    expect(g.nodes).toHaveLength(0);
    expect(graph.nodes).toEqual([{ id, type: 'ai.decide', config: { prompt: 'p' }, position: { x: 1, y: 2 } }]);
  });

  it('removeNodes drops attached connections', () => {
    const g = graphOf([['a', 'ai.decide'], ['b', 'act'], ['c', 'act']], [wire('a', 'si', 'b', 'in'), wire('b', 'out', 'c', 'in')]);
    const out = removeNodes(g, ['b']);
    expect(out.nodes.map((n) => n.id)).toEqual(['a', 'c']);
    expect(out.connections).toHaveLength(0);
    expect(g.connections).toHaveLength(2);
  });

  it('moveNode and updateConfig change only the target node', () => {
    const g = graphOf([['a', 'act'], ['b', 'act']]);
    const moved = moveNode(g, 'a', { x: 9, y: 9 });
    expect(moved.nodes[0]!.position).toEqual({ x: 9, y: 9 });
    expect(moved.nodes[1]).toBe(g.nodes[1]);
    const updated = updateConfig(g, 'b', { k: 1 });
    expect(updated.nodes[1]!.config).toEqual({ k: 1 });
    expect(updated.nodes[0]).toBe(g.nodes[0]);
  });

  it('connect refuses self loop, duplicate, unknown port, taken output', () => {
    const g = graphOf([['a', 'ai.decide'], ['b', 'act'], ['c', 'act']]);
    expect(connect(g, wire('a', 'si', 'a', 'in'), cat)).toEqual({ error: 'self_loop' });
    expect(connect(g, wire('a', 'boh', 'b', 'in'), cat)).toEqual({ error: 'unknown_port' });
    expect(connect(g, wire('a', 'si', 'b', 'nope'), cat)).toEqual({ error: 'unknown_port' });
    const g2 = { ...g, connections: [wire('a', 'si', 'b', 'in')] };
    expect(connect(g2, wire('a', 'si', 'b', 'in'), cat)).toEqual({ error: 'duplicate' });
    expect(connect(g2, wire('a', 'si', 'c', 'in'), cat)).toEqual({ error: 'output_taken' });
  });

  it('connect refuses wires touching a node of an unknown type', () => {
    const g = graphOf([['a', 'gone'], ['b', 'act']]);
    expect(connect(g, wire('a', 'out', 'b', 'in'), cat)).toEqual({ error: 'unknown_port' });
  });

  it('connect allows merge into the same input', () => {
    const g = graphOf([['a', 'ai.decide'], ['b', 'act']], [wire('a', 'si', 'b', 'in')]);
    const r = connect(g, wire('a', 'no', 'b', 'in'), cat);
    expect('graph' in r && r.graph.connections).toHaveLength(2);
    expect(g.connections).toHaveLength(1);
  });

  it('disconnect removes exactly that wire', () => {
    const g = graphOf([['a', 'ai.decide'], ['b', 'act']], [wire('a', 'si', 'b', 'in'), wire('a', 'no', 'b', 'in')]);
    expect(disconnect(g, wire('a', 'si', 'b', 'in')).connections).toEqual([wire('a', 'no', 'b', 'in')]);
  });
});
