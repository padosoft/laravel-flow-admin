import { describe, expect, it } from 'vitest';
import { graphOf, schema, wire } from '../test/builders';
import type { GraphV2 } from '../types';
import { autoLayout, layoutGraph } from './autoLayout';

const chain3 = (): GraphV2 => {
  const g = graphOf([['a', 'x'], ['b', 'x'], ['c', 'x']], [wire('a', 'out', 'b', 'in'), wire('b', 'out', 'c', 'in')]);
  return { ...g, nodes: g.nodes.map((n) => ({ ...n, position: null })) };
};
const pos = (g: GraphV2, id: string) => g.nodes.find((n) => n.id === id)!.position!;
const strip = (g: GraphV2) => ({ ...g, nodes: g.nodes.map((n) => ({ ...n, position: null })) });

function randomDag(nodes: number, edges: number, seed: number): GraphV2 {
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const ids = Array.from({ length: nodes }, (_, i) => `n${i}`);
  const seen = new Set<string>();
  const connections: ReturnType<typeof wire>[] = [];
  while (connections.length < edges) {
    const a = Math.floor(rnd() * (nodes - 1));
    const b = a + 1 + Math.floor(rnd() * (nodes - a - 1));
    const port = `o${connections.length}`;
    const k = `${a}>${b}`;
    if (seen.has(k)) continue;
    seen.add(k);
    connections.push(wire(ids[a]!, port, ids[b]!, 'in'));
  }
  return { schema_version: 1, kind: 'laravel-flow', metadata: {}, nodes: ids.map((id) => ({ id, type: 'x', config: {}, position: null })), connections };
}

describe('autoLayout', () => {
  it('LR puts each successor to the right', async () => {
    const out = await autoLayout(chain3());
    expect(pos(out, 'b').x).toBeGreaterThan(pos(out, 'a').x);
    expect(pos(out, 'c').x).toBeGreaterThan(pos(out, 'b').x);
  });

  it('TB puts successors below', async () => {
    const out = await autoLayout(chain3(), 'TB');
    expect(pos(out, 'b').y).toBeGreaterThan(pos(out, 'a').y);
    expect(pos(out, 'c').y).toBeGreaterThan(pos(out, 'b').y);
  });

  it('does not mutate input and keeps everything but positions', async () => {
    const g = chain3();
    const out = await autoLayout(g);
    expect(g.nodes[0]!.position).toEqual(null);
    expect(strip(out)).toEqual(strip(g));
  });

  it('handles an empty graph and isolated nodes', async () => {
    const empty: GraphV2 = { schema_version: 1, kind: 'laravel-flow', metadata: {}, nodes: [], connections: [] };
    expect(await autoLayout(empty)).toEqual(empty);
    const iso = await autoLayout(graphOf([['a', 'x'], ['b', 'x']]));
    expect(pos(iso, 'a')).not.toEqual(pos(iso, 'b'));
  });

  it('is deterministic', async () => {
    const g = randomDag(30, 40, 7);
    expect(await autoLayout(g)).toEqual(await autoLayout(g));
  });

  it('orders branches as the catalog declares the outputs', async () => {
    const g = graphOf(
      [['ai', 'ai.decide'], ['yes', 'x'], ['no', 'x'], ['und', 'x']],
      [wire('ai', 'non_deciso', 'und', 'in'), wire('ai', 'no', 'no', 'in'), wire('ai', 'si', 'yes', 'in')],
    );
    const cat = new Map([['ai.decide', schema('ai.decide', { outputs: [{ id: 'si', label: 'Yes' }, { id: 'no', label: 'No' }, { id: 'non_deciso', label: 'Undecided' }] })]]);
    const out = await layoutGraph(g, 'LR', cat);
    expect(pos(out, 'yes').y).toBeLessThan(pos(out, 'no').y);
    expect(pos(out, 'no').y).toBeLessThan(pos(out, 'und').y);
  });

  it('lays out 200 nodes under 1000ms', async () => {
    const g = randomDag(200, 260, 42);
    const t = performance.now();
    await autoLayout(g);
    expect(performance.now() - t).toBeLessThan(1000);
  });
});
