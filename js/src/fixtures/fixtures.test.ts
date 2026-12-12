import { describe, expect, it } from 'vitest';
import { connect } from '../graph/ops';
import { defaultLabels } from '../labels/defaultLabels';
import type { GraphV2 } from '../types';
import { mockupCatalog } from './catalog';
import { italianLabels } from './italianLabels';
import { mockupRun } from './mockupRun';
import { mockupStudioGraph } from './mockupStudio';

const byCategory = (cat: string) => mockupCatalog.filter((s) => s.category === cat).length;

describe('mockup fixtures', () => {
  it('the catalog mirrors the palette of mockup 04', () => {
    expect([byCategory('trigger'), byCategory('condition'), byCategory('ai'), byCategory('action'), byCategory('flow')]).toEqual([3, 2, 2, 6, 4]);
    expect(mockupCatalog.filter((s) => s.disabledReason)).toHaveLength(1);
  });

  it('every connection of the studio graph passes connect() on the catalog', () => {
    const catalog = new Map(mockupCatalog.map((s) => [s.type, s]));
    let g: GraphV2 = { ...mockupStudioGraph, connections: [] };
    for (const c of mockupStudioGraph.connections) {
      const r = connect(g, c, catalog);
      expect(r, JSON.stringify(c)).not.toHaveProperty('error');
      if ('graph' in r) g = r.graph;
    }
    expect(mockupStudioGraph.nodes).toHaveLength(7);
  });

  it('the run path only names nodes of the run graph', () => {
    const ids = new Set(mockupRun.graph!.nodes.map((n) => n.id));
    expect(mockupRun.path.every((id) => ids.has(id))).toBe(true);
    expect(mockupRun.nodes.every((n) => ids.has(n.id))).toBe(true);
  });

  it('italianLabels only uses keys of defaultLabels', () => {
    expect(Object.keys(italianLabels).filter((k) => !(k in defaultLabels))).toEqual([]);
  });
});
