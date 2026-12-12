import '@xyflow/react/dist/style.css';
import './theme/theme.css';
import './theme/studio.css';
import type { JSX } from 'react';
import type { ConditionField, ConditionGroup, FieldRenderer, GraphV2, NodeTypeSchema, RunView } from './types';
import type { StudioLabels } from './labels/defaultLabels';

export { defaultLabels } from './labels/defaultLabels';

const notImplemented = (): never => {
  throw new Error('not implemented');
};

export function FlowStudio(_props: {
  catalog: NodeTypeSchema[];
  value: GraphV2;
  onChange: (g: GraphV2) => void;
  renderers?: Record<string, FieldRenderer>;
  readOnly?: boolean;
  run?: RunView;
  orientation?: 'LR' | 'TB';
  labels?: Partial<StudioLabels>;
  onSelectNode?: (id: string | null) => void;
}): JSX.Element {
  return notImplemented();
}

export function ConditionBuilder(_p: {
  fields: ConditionField[];
  value: ConditionGroup;
  onChange(v: ConditionGroup): void;
  renderers?: Record<string, FieldRenderer>;
  readOnly?: boolean;
  labels?: Partial<StudioLabels>;
}): JSX.Element {
  return notImplemented();
}

export function RunTimeline(_p: {
  run: RunView;
  onRetry?(fromNodeId?: string): void;
  onRerunNode?(nodeId: string): void;
  labels?: Partial<StudioLabels>;
}): JSX.Element {
  return notImplemented();
}

export function autoLayout(_g: GraphV2, _orientation: 'LR' | 'TB' = 'LR'): Promise<GraphV2> {
  return Promise.reject(new Error('not implemented'));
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
