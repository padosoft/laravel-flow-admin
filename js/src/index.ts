import '@xyflow/react/dist/style.css';
import './theme/theme.css';
import './theme/studio.css';
import type { JSX } from 'react';

export { defaultLabels } from './labels/defaultLabels';
export { autoLayout } from './layout/autoLayout';
export { ConditionBuilder } from './conditions/ConditionBuilder';
export { RunTimeline } from './run/RunTimeline';
import { FlowStudio as FlowStudioImpl, type FlowStudioProps } from './studio/FlowStudio';

export type { FlowStudioProps } from './studio/FlowStudio';
export type { AddNodeOptions, FlowPosition, FlowStudioHandle, StudioCommand, StudioCommandResult, StudioLayout } from './studio/commands';

/** Visual editor of a laravel-flow graph (contract §4), fully controlled through `value`/`onChange`. */
export const FlowStudio: (props: FlowStudioProps) => JSX.Element = FlowStudioImpl;

export type {
  ConditionField,
  ConditionFieldType,
  ConditionGroup,
  ConditionLeaf,
  ConditionOperator,
  FieldRenderer,
  GraphConnectionV2,
  GraphNodeV2,
  GraphV2,
  JSONSchema,
  NodeCategory,
  NodeStatus,
  NodeTypeSchema,
  PortSchema,
  RefOption,
  ResolveRefOptions,
  RunNodeView,
  RunStatus,
  RunView,
  UiField,
  UiSchema,
} from './types';
export type { StudioLabels } from './labels/defaultLabels';
