import type { GraphV2 } from '../types';

/** A point in canvas (flow) coordinates. */
export interface FlowPosition {
  x: number;
  y: number;
}

/**
 * `full` (default): toolbar, palette, canvas and inspector.
 * `canvas`: the canvas alone, for hosts that draw palette, inspector and toolbar
 * themselves (e.g. natively around an Expo DOM component).
 */
export type StudioLayout = 'full' | 'canvas';

export interface AddNodeOptions {
  /** Where to put the node; default: after `after` (or the selected node), else the centre of the view. */
  position?: FlowPosition;
  /** Places the node after this one and wires its first free output to the new node's first input. */
  after?: string;
  /** Selects the new node (and notifies `onSelectNode`). Default false. */
  select?: boolean;
}

/**
 * Serializable commands for hosts that cannot hold a ref (pass them through the
 * `commands` prop). Each runs once per `id`; ids must be unique for the life of the Studio.
 */
export type StudioCommand = { id: string | number } & (
  | ({ type: 'addNode'; nodeType: string } & AddNodeOptions)
  | { type: 'updateNodeConfig'; nodeId: string; config: Record<string, unknown> }
  | { type: 'removeNodes'; nodeIds: string[] }
  | { type: 'selectNode'; nodeId: string | null }
  | { type: 'fitView' }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'autoLayout' }
  | { type: 'cancelConnect' }
);

/** Outcome of one command of the `commands` prop (`nodeId`: the node added by `addNode`). */
export interface StudioCommandResult {
  id: string | number;
  type: StudioCommand['type'];
  ok: boolean;
  nodeId?: string | null;
}

/** Imperative handle of `<FlowStudio ref={…}>` (e.g. behind Expo's `useDOMImperativeHandle`). */
export interface FlowStudioHandle {
  /** Adds a node of `nodeType` with its schema defaults; returns its id, or null when refused (unknown, disabled, read only). */
  addNode(nodeType: string, options?: AddNodeOptions): string | null;
  /** Replaces the settings of a node (one undo step per node while editing). */
  updateNodeConfig(nodeId: string, config: Record<string, unknown>): void;
  removeNodes(nodeIds: string[]): void;
  selectNode(nodeId: string | null): void;
  fitView(): void;
  undo(): void;
  redo(): void;
  autoLayout(): Promise<void>;
  /** Leaves the two-tap connect mode, if active. */
  cancelConnect(): void;
  /** The current graph (the last emitted or received one). */
  getGraph(): GraphV2;
}
