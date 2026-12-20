import { describe, expect, it } from 'vitest';

describe('package entry', () => {
  it('exports the contract surface', async () => {
    const m = await import('./index');
    expect(Object.keys(m).sort()).toEqual([
      'ConditionBuilder',
      'DEFAULT_MAX_PARAM_FIELDS',
      'FlowStudio',
      'PARAM_KEY_MAX_LENGTH',
      'PARAM_KEY_PATTERN',
      'ParamSchemaEditor',
      'ParamSchemaField',
      'RunTimeline',
      'autoLayout',
      'defaultLabels',
      'defaultParamTypes',
      'fromJsonSchema',
      'paramKeyFrom',
      'sanitizeParamKey',
      'toJsonSchema',
      'validateParamFields',
    ]);
  });
});
