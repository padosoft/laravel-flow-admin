import { describe, expect, it } from 'vitest';
import { graphOf, wire } from '../test/builders';
import { deepEqual, externalEditKey, isOtherGraph, sameGraph } from './sameGraph';

describe('sameGraph', () => {
  it('ignores key order and undefined keys (a graph rebuilt by a JSON bridge)', () => {
    const g = graphOf([['a', 'notify'], ['b', 'notify']], [wire('a', 'out', 'b', 'in')]);
    const copy = JSON.parse(JSON.stringify(g));
    copy.nodes[0] = { position: copy.nodes[0].position, config: {}, type: 'notify', id: 'a' };
    expect(sameGraph(g, copy)).toBe(true);
    expect(deepEqual({ a: 1, b: undefined }, { a: 1 })).toBe(true);
    expect(deepEqual([1, 2], [2, 1])).toBe(false);
    expect(deepEqual({ a: [1] }, { a: { 0: 1 } })).toBe(false);
  });

  it('a graph with no node in common is another graph', () => {
    expect(isOtherGraph(graphOf([['a', 'notify']]), graphOf([['b', 'notify']]))).toBe(true);
    expect(isOtherGraph(graphOf([['a', 'notify']]), graphOf([['a', 'notify'], ['b', 'notify']]))).toBe(false);
    expect(isOtherGraph(graphOf([]), graphOf([['b', 'notify']]))).toBe(false);
  });

  it('a config edit of one node coalesces like the built-in inspector', () => {
    const g = graphOf([['a', 'notify'], ['b', 'notify']]);
    const one = { ...g, nodes: [{ ...g.nodes[0]!, config: { x: 1 } }, g.nodes[1]!] };
    const two = { ...one, nodes: [one.nodes[0]!, { ...g.nodes[1]!, config: { y: 1 } }] };
    expect(externalEditKey(g, one)).toBe('config:a');
    expect(externalEditKey(g, two)).toBeUndefined();
    expect(externalEditKey(g, { ...one, connections: [wire('a', 'out', 'b', 'in')] })).toBeUndefined();
  });
});
