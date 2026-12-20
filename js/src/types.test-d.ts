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

test('3.1 touch / canvas-only surface (serializable callbacks and commands)', async () => {
  type P = import('./index').FlowStudioProps;
  type Cmd = import('./index').StudioCommand;
  type Handle = import('./index').FlowStudioHandle;
  expectTypeOf<P['onChange']>().toEqualTypeOf<((g: GraphV2) => void) | undefined>();
  expectTypeOf<P['touchMode']>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<P['layout']>().toEqualTypeOf<'full' | 'canvas' | undefined>();
  expectTypeOf<NonNullable<P['onSelectNode']>>().parameters.toEqualTypeOf<[id: string | null]>();
  expectTypeOf<NonNullable<P['onGraphChange']>>().parameters.toEqualTypeOf<[graph: GraphV2]>();
  expectTypeOf<NonNullable<P['onRequestAddNode']>>().parameters.toEqualTypeOf<[position: { x: number; y: number }, afterNodeId: string | null]>();
  expectTypeOf<Cmd['type']>().toEqualTypeOf<'addNode' | 'updateNodeConfig' | 'removeNodes' | 'selectNode' | 'fitView' | 'undo' | 'redo' | 'autoLayout' | 'cancelConnect'>();
  expectTypeOf<Handle['addNode']>().returns.toEqualTypeOf<string | null>();
  expectTypeOf<Handle['getGraph']>().returns.toEqualTypeOf<GraphV2>();
});

test('3.2 palette sections, badges and field schema editor', () => {
  type P = import('./index').FlowStudioProps;
  type Field = import('./index').ParamField;
  type TypeOption = import('./index').ParamTypeOption;
  expectTypeOf<P['paletteGroups']>().toEqualTypeOf<import('./index').PaletteGroup[] | undefined>();
  expectTypeOf<NodeTypeSchema['group']>().toEqualTypeOf<string | undefined>();
  expectTypeOf<NodeTypeSchema['badge']>().toEqualTypeOf<string | undefined>();
  expectTypeOf<Field['key']>().toEqualTypeOf<string>();
  expectTypeOf<Field['options']>().toEqualTypeOf<{ value: string; label: string }[] | undefined>();
  expectTypeOf<TypeOption['hasOptions']>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<typeof import('./index').toJsonSchema>().returns.toEqualTypeOf<import('./index').JSONSchema>();
  expectTypeOf<typeof import('./index').ParamSchemaField>().toExtend<FieldRenderer>();
});
