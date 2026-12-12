import type { JSX } from 'react';

/** The JSON Schema subset the inspector understands (extra keywords pass through). */
export type JSONSchema = {
  type?: string | string[];
  title?: string;
  description?: string;
  properties?: Record<string, JSONSchema>;
  required?: string[];
  items?: JSONSchema;
  enum?: (string | number)[];
  default?: unknown;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  format?: string;
  writeOnly?: boolean;
  [k: string]: unknown;
};

export type NodeCategory = 'trigger' | 'condition' | 'ai' | 'action' | 'flow';

export interface PortSchema {
  id: string;
  label: string;
}

/** One palette entry, as served by `GET {prefix}/catalog`. */
export interface NodeTypeSchema {
  type: string;
  category: NodeCategory;
  label: string;
  description: string;
  icon: string;
  color?: string;
  inputs: { id: string; label: string }[];
  outputs: { id: string; label: string }[];
  configSchema: JSONSchema;
  uiSchema?: { [field: string]: { renderer: string; props?: Record<string, unknown> } };
  disabledReason?: string;
}

export interface GraphNodeV2 {
  id: string;
  type: string;
  config: Record<string, unknown>;
  position: { x: number; y: number } | null;
}

export interface GraphConnectionV2 {
  sourceNodeId: string;
  sourcePortKey: string;
  targetNodeId: string;
  targetPortKey: string;
}

/** The core graph envelope (GraphSerializer of padosoft/laravel-flow). */
export interface GraphV2 {
  schema_version: 1;
  kind: 'laravel-flow';
  metadata: Record<string, unknown>;
  nodes: GraphNodeV2[];
  connections: GraphConnectionV2[];
}

export type ConditionOperator =
  | 'eq'
  | 'neq'
  | 'in'
  | 'not_in'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'between'
  | 'contains'
  | 'starts_with'
  | 'before'
  | 'after'
  | 'within_days'
  | 'is_true'
  | 'is_false'
  | 'not_between'
  | 'is_empty';

export interface ConditionLeaf {
  field: string;
  operator: ConditionOperator;
  value: unknown;
}

export interface ConditionGroup {
  op: 'and' | 'or';
  items: (ConditionGroup | ConditionLeaf)[];
}

/** Entity reference types: their values are ids chosen through a host renderer. */
export type ConditionRefType = 'persona' | 'azienda' | 'sede' | 'reparto' | 'causale' | 'ruolo' | 'contratto' | 'livello' | 'mansione' | 'tag';

export type ConditionFieldType = ConditionRefType | 'enum' | 'number' | 'date' | 'bool' | 'text';

export interface ConditionField {
  key: string;
  label: string;
  type: ConditionFieldType;
  options?: { value: string | number; label: string }[];
  unit?: string;
  renderer?: string;
  /** Optional: groups fields in the picker. */
  group?: string;
  /** Optional: props passed to the host renderer. */
  props?: Record<string, unknown>;
  /** Optional: restricts the operators offered for this field. */
  operators?: ConditionOperator[];
}

/** Run status strings of the core (`flow_runs.status`). */
export type RunStatus =
  | 'pending'
  | 'running'
  | 'paused'
  | 'succeeded'
  | 'partially_succeeded'
  | 'failed'
  | 'compensated'
  | 'aborted'
  | 'dead_letter'
  | 'timed_out';

export type NodeStatus = 'pending' | 'running' | 'succeeded' | 'failed' | 'skipped' | 'timed_out' | 'waiting';

export interface RunNodeView {
  id: string;
  type: string;
  category: NodeCategory | null;
  status: NodeStatus;
  startedAt: string | null;
  durationMs: number | null;
  input?: Record<string, unknown> | null;
  output?: Record<string, unknown> | null;
  error?: string | null;
  operationId?: string | null;
  /** Additive: display label resolved by the server (catalog label, else type). */
  label?: string;
  /** Additive: free-text summary from the host presenter (e.g. the AI's reason). */
  summary?: string | null;
  /** Additive: the raw core status before mapping. */
  rawStatus?: string;
  finishedAt?: string | null;
  attempts?: number;
}

/** `GET {prefix}/runs/{runId}` — pass it unchanged to FlowStudio and RunTimeline. */
export interface RunView {
  id: string;
  status: RunStatus | (string & {});
  definitionName: string;
  version: number | null;
  startedAt: string | null;
  finishedAt: string | null;
  nodes: RunNodeView[];
  /** Node ids on the executed path, in execution order. */
  path: string[];
  /** Additive: the graph the run executed (snapshot), shown instead of the draft. */
  graph?: GraphV2;
  /** Additive: connections on the executed path (derived from `path` when absent). */
  pathConnections?: GraphConnectionV2[];
  durationMs?: number | null;
  /** Additive: what the current user may do (retry buttons). */
  can?: { retry: boolean };
}

export type FieldRenderer = (p: {
  value: unknown;
  onChange: (v: unknown) => void;
  schema: JSONSchema;
  props?: Record<string, unknown>;
}) => JSX.Element;

export type { StudioLabels } from './labels/defaultLabels';
