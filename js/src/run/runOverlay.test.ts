import { describe, expect, it } from 'vitest';
import { buildRunOverlay } from './runOverlay';
import { failedRun } from './testRun';

describe('buildRunOverlay', () => {
  it('marks path nodes and edges; nodes off the path are not_reached', () => {
    const o = buildRunOverlay(failedRun());
    expect(o.nodes.get('conferma')).toEqual({ status: 'not_reached', onPath: false });
    expect(o.nodes.get('decide')).toEqual({ status: 'succeeded', onPath: true });
    expect(o.edges.has('decide.si>approva.in')).toBe(true);
    expect(o.edges.has('decide.no>conferma.in')).toBe(false);
  });

  it('a failed node is on the path with the failed status', () => {
    expect(buildRunOverlay(failedRun()).nodes.get('avvisa')).toEqual({ status: 'failed', onPath: true });
  });

  it('uses pathConnections when the server sends them', () => {
    const o = buildRunOverlay(failedRun({ pathConnections: [{ sourceNodeId: 'trigger', sourcePortKey: 'out', targetNodeId: 'filtro', targetPortKey: 'in' }] }));
    expect([...o.edges]).toEqual(['trigger.out>filtro.in']);
  });

  it('a skipped node off the path keeps its status', () => {
    const run = failedRun();
    run.nodes = run.nodes.map((n) => (n.id === 'conferma' ? { ...n, status: 'skipped' } : n));
    expect(buildRunOverlay(run).nodes.get('conferma')).toEqual({ status: 'skipped', onPath: false });
  });

  it('works without a graph snapshot', () => {
    const o = buildRunOverlay(failedRun({ graph: undefined }));
    expect(o.nodes.get('trigger')).toEqual({ status: 'succeeded', onPath: true });
    expect(o.edges.size).toBe(0);
  });
});
