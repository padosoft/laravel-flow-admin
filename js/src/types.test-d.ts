import { expectTypeOf, test } from 'vitest';
import type { ConditionField, FieldRenderer, GraphV2, NodeTypeSchema, ResolveRefOptions, RunNodeView, RunView } from './index';

test('public types match the contract', () => {
  expectTypeOf<GraphV2['schema_version']>().toEqualTypeOf<1>();
  expectTypeOf<GraphV2['kind']>().toEqualTypeOf<'laravel-flow'>();
  expectTypeOf<Parameters<FieldRenderer>[0]>().toHaveProperty('onChange');
  expectTypeOf<NodeTypeSchema['category']>().toEqualTypeOf<'trigger' | 'condition' | 'ai' | 'action' | 'flow'>();
  expectTypeOf<NodeTypeSchema['inputs']>().toEqualTypeOf<{ id: string; label: string }[]>();
  expectTypeOf<RunView['path']>().toEqualTypeOf<string[]>();
  expectTypeOf<RunNodeView['status']>().toEqualTypeOf<'pending' | 'running' | 'succeeded' | 'failed' | 'skipped' | 'timed_out' | 'waiting'>();
  expectTypeOf<ConditionField['key']>().toEqualTypeOf<string>();
  // Generic types only: domain references are `ref` + a free `refType` chosen by the host.
  expectTypeOf<ConditionField['type']>().toEqualTypeOf<'string' | 'number' | 'boolean' | 'date' | 'datetime' | 'time' | 'enum' | 'ref' | 'list'>();
  expectTypeOf<ConditionField['refType']>().toEqualTypeOf<string | undefined>();
  expectTypeOf<Parameters<ResolveRefOptions>>().toEqualTypeOf<[refType: string, query: string]>();
});
