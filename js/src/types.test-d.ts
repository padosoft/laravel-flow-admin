import { expectTypeOf, test } from 'vitest';
import type { ConditionField, FieldRenderer, GraphV2, NodeTypeSchema, RunNodeView, RunView } from './index';

test('public types match the contract', () => {
  expectTypeOf<GraphV2['schema_version']>().toEqualTypeOf<1>();
  expectTypeOf<GraphV2['kind']>().toEqualTypeOf<'laravel-flow'>();
  expectTypeOf<Parameters<FieldRenderer>[0]>().toHaveProperty('onChange');
  expectTypeOf<NodeTypeSchema['category']>().toEqualTypeOf<'trigger' | 'condition' | 'ai' | 'action' | 'flow'>();
  expectTypeOf<NodeTypeSchema['inputs']>().toEqualTypeOf<{ id: string; label: string }[]>();
  expectTypeOf<RunView['path']>().toEqualTypeOf<string[]>();
  expectTypeOf<RunNodeView['status']>().toEqualTypeOf<'pending' | 'running' | 'succeeded' | 'failed' | 'skipped' | 'timed_out' | 'waiting'>();
  expectTypeOf<ConditionField['key']>().toEqualTypeOf<string>();
  expectTypeOf<ConditionField['type']>().toEqualTypeOf<
    'persona' | 'azienda' | 'sede' | 'reparto' | 'causale' | 'ruolo' | 'contratto' | 'livello' | 'mansione' | 'tag' | 'enum' | 'number' | 'date' | 'bool' | 'text'
  >();
});
