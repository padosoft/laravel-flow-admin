import { describe, expect, it } from 'vitest';

describe('package entry', () => {
  it('exports the contract surface', async () => {
    const m = await import('./index');
    expect(Object.keys(m).sort()).toEqual(['ConditionBuilder', 'FlowStudio', 'RunTimeline', 'autoLayout', 'defaultLabels']);
  });
});
