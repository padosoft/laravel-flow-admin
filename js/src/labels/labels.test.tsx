import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ConditionOperator, NodeStatus } from '../types';
import { defaultLabels, type StudioLabels } from './defaultLabels';
import { LabelsProvider, useLabels } from './LabelsContext';

function Probe({ k, vars }: { k: keyof StudioLabels; vars?: Record<string, string | number> }) {
  const t = useLabels();
  return <span>{t(k, vars)}</span>;
}

function* walk(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* walk(path);
    else if (/\.tsx?$/.test(name) && !/\.(test|stories)\.tsx?$/.test(name)) yield path;
  }
}

describe('labels', () => {
  it('uses English defaults without a provider', () => {
    render(<Probe k="palette.title" />);
    expect(screen.getByText(defaultLabels['palette.title'])).toBeInTheDocument();
  });

  it('host labels override defaults', () => {
    render(
      <LabelsProvider labels={{ 'palette.title': 'Blocchi' }}>
        <Probe k="palette.title" />
      </LabelsProvider>,
    );
    expect(screen.getByText('Blocchi')).toBeInTheDocument();
  });

  it('nested providers merge with the outer one', () => {
    render(
      <LabelsProvider labels={{ 'palette.title': 'Blocchi' }}>
        <LabelsProvider labels={{ 'palette.search': 'Cerca' }}>
          <Probe k="palette.title" />
          <Probe k="palette.search" />
        </LabelsProvider>
      </LabelsProvider>,
    );
    expect(screen.getByText('Blocchi')).toBeInTheDocument();
    expect(screen.getByText('Cerca')).toBeInTheDocument();
  });

  it('interpolates vars', () => {
    render(<Probe k="inspector.unknownType" vars={{ type: 'x.y' }} />);
    expect(screen.getByText('Unknown node type “x.y”')).toBeInTheDocument();
  });

  it('every label key used in src exists', () => {
    const used = new Set<string>();
    for (const file of walk(join(import.meta.dirname, '..'))) {
      for (const m of readFileSync(file, 'utf8').matchAll(/\bt\(\s*'([a-zA-Z.]+)'/g)) used.add(m[1]!);
    }
    const missing = [...used].filter((k) => !(k in defaultLabels));
    expect(missing).toEqual([]);
  });

  it('every operator and node status has a label', () => {
    const ops: ConditionOperator[] = ['eq', 'neq', 'in', 'not_in', 'gt', 'gte', 'lt', 'lte', 'between', 'contains', 'starts_with', 'before', 'after', 'within_days', 'is_true', 'is_false', 'not_between', 'is_empty'];
    const statuses: NodeStatus[] = ['pending', 'running', 'succeeded', 'failed', 'skipped', 'timed_out', 'waiting'];
    for (const op of ops) expect(defaultLabels).toHaveProperty([`conditions.op.${op}`]);
    for (const s of statuses) expect(defaultLabels).toHaveProperty([`run.status.${s}`]);
    expect(defaultLabels).toHaveProperty(['run.status.notReached']);
    for (const c of ['trigger', 'condition', 'ai', 'action', 'flow']) expect(defaultLabels).toHaveProperty([`category.${c}`]);
  });
});
