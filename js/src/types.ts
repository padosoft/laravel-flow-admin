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

/** The control of one config field: a host renderer or a builtin (`select`, `textarea`, …) and its props (e.g. `options`). */
export interface UiField {
  renderer: string;
  props?: Record<string, unknown>;
}

/**
 * Field → control. Nested object properties are addressed either with a dotted
 * path key (`'approver.id': { renderer: 'person' }`) or with a nested map
 * (`approver: { id: { renderer: 'person' } }`, an entry without `renderer`).
 * An entry with `renderer` on an object property renders the whole object.
 */
export interface UiSchema {
  [field: string]: UiField | UiSchema;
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
  uiSchema?: UiSchema;
  disabledReason?: string;
  /**
   * 3.2 — Palette section of the entry (an `id` of the `paletteGroups` prop of FlowStudio).
   * Without it, or with an id that is not listed, the entry goes in the section of its category.
   */
  group?: string;
  /**
   * 3.2 — Small badge next to the label in the palette and on the block: `'new'` shows the
   * translatable `badge.new` label, any other text is shown as it is.
   */
  badge?: string;
}

/** 3.2 — One palette section: `id` (matched by `NodeTypeSchema.group`), visible `label`, dot colour of a category. */
export interface PaletteGroup {
  id: string;
  label: string;
  /** Colour of the section dot; default: the category of its first entry. */
  category?: NodeCategory;
}

/** 3.2 — One choosable value of a `ParamField` whose type has options. */
export interface ParamFieldOption {
  value: string;
  label: string;
}

/**
 * 3.2 — One field of a parameter (or output) schema, as edited by `ParamSchemaEditor`.
 * `key` matches `^[a-z][a-z0-9_]*$`; `type` is the `value` of one of the editor's `types`.
 */
export interface ParamField {
  key: string;
  type: string;
  label: string;
  required?: boolean;
  default?: unknown;
  note?: string;
  options?: ParamFieldOption[];
}

/**
 * 3.2 — A field type offered by `ParamSchemaEditor` (the host's list, with its own labels).
 * `schema` is the JSON Schema of a field of this type, used by `toJsonSchema` / `fromJsonSchema`.
 */
export interface ParamTypeOption {
  value: string;
  label: string;
  /** JSON Schema of a field of this type (default `{ type: 'string' }`); extra keywords pass through. */
  schema?: JSONSchema;
  /** Values picked from the field's `options` (`enum`, or `items.enum` for arrays). */
  hasOptions?: boolean;
  /** Control of the default value; inferred from `schema.type` when absent (`none` hides it). */
  defaultInput?: 'text' | 'number' | 'boolean' | 'none';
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

/**
 * Value types of a condition field. Domain entities are always `ref` plus a
 * free `refType` chosen by the host (e.g. 'customer', 'project'): the package
 * knows no domain names.
 */
export type ConditionFieldType = 'string' | 'number' | 'boolean' | 'date' | 'datetime' | 'time' | 'enum' | 'ref' | 'list';

/** One choosable value of a `ref` field: the id goes into the graph, the label is display only. */
export interface RefOption {
  value: string | number;
  label: string;
  description?: string;
}

/** Host lookup for `ref` fields: options of `refType` matching `query` ('' = the first page). */
export type ResolveRefOptions = (refType: string, query: string) => RefOption[] | Promise<RefOption[]>;

export interface ConditionField {
  key: string;
  label: string;
  type: ConditionFieldType;
  /** For `type: 'ref'`: what the ids refer to, passed to `resolveRefOptions`. Free text owned by the host. */
  refType?: string;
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
