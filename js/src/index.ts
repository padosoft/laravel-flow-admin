import '@xyflow/react/dist/style.css';
import './theme/theme.css';
import './theme/studio.css';
import type { JSX } from 'react';

export { defaultLabels } from './labels/defaultLabels';
export { autoLayout } from './layout/autoLayout';
export { ConditionBuilder } from './conditions/ConditionBuilder';
export { RunTimeline } from './run/RunTimeline';
export { ParamSchemaEditor } from './params/ParamSchemaEditor';
export type { ParamSchemaEditorProps } from './params/ParamSchemaEditor';
export { ParamSchemaField } from './params/ParamSchemaField';
export {
  DEFAULT_MAX_PARAM_FIELDS,
  PARAM_KEY_MAX_LENGTH,
  PARAM_KEY_PATTERN,
  defaultParamTypes,
  fromJsonSchema,
  paramKeyFrom,
  sanitizeParamKey,
  toJsonSchema,
  validateParamFields,
} from './params/paramSchema';
export type { ParamFieldError, ParamFieldErrorCode, ParamSchemaOptions, ToJsonSchemaOptions } from './params/paramSchema';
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
  PaletteGroup,
  ParamField,
  ParamFieldOption,
  ParamTypeOption,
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
