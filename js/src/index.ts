import '@xyflow/react/dist/style.css';
import './theme/theme.css';
import './theme/studio.css';
import type { JSX } from 'react';
import type { RunView } from './types';
import type { StudioLabels } from './labels/defaultLabels';

export { defaultLabels } from './labels/defaultLabels';
export { autoLayout } from './layout/autoLayout';
export { ConditionBuilder } from './conditions/ConditionBuilder';
import { FlowStudio as FlowStudioImpl, type FlowStudioProps } from './studio/FlowStudio';

/** Visual editor of a laravel-flow graph (contract §4), fully controlled through `value`/`onChange`. */
export const FlowStudio: (props: FlowStudioProps) => JSX.Element = FlowStudioImpl;

const notImplemented = (): never => {
  throw new Error('not implemented');
};

export function RunTimeline(_p: {
  run: RunView;
  onRetry?(fromNodeId?: string): void;
  onRerunNode?(nodeId: string): void;
  labels?: Partial<StudioLabels>;
}): JSX.Element {
  return notImplemented();
}


export type {
  ConditionField,
  ConditionFieldType,
  ConditionGroup,
  ConditionLeaf,
  ConditionOperator,
  ConditionRefType,
  FieldRenderer,
  GraphConnectionV2,
  GraphNodeV2,
  GraphV2,
  JSONSchema,
  NodeCategory,
  NodeStatus,
  NodeTypeSchema,
  PortSchema,
  RunNodeView,
  RunStatus,
  RunView,
} from './types';
export type { StudioLabels } from './labels/defaultLabels';
