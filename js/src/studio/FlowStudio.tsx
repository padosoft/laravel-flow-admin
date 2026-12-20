import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  applyNodeChanges,
  useReactFlow,
  useStore,
  useUpdateNodeInternals,
  useStoreApi,
  useViewport,
  type Connection,
  type EdgeChange,
  type NodeChange,
  type OnSelectionChangeParams,
} from '@xyflow/react';
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type JSX,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type Ref,
} from 'react';
import { edgeKey, gridPosition, toFlowEdge, type StudioFlowEdge, type StudioFlowNode } from '../graph/flowAdapter';
import { addNode, connect, disconnect, moveNode, removeNodes, updateConfig, type ConnectError } from '../graph/ops';
import { inputPortKeys, outputPortKeys } from '../graph/ports';
import { LabelsProvider, useLabels } from '../labels/LabelsContext';
import type { StudioLabels } from '../labels/defaultLabels';
import { layoutGraph } from '../layout/autoLayout';
import { buildRunOverlay, type RunOverlay } from '../run/runOverlay';
import { RefOptionsContext } from '../schema/fieldContext';
import type { FieldRenderer, GraphConnectionV2, GraphNodeV2, GraphV2, JSONSchema, NodeTypeSchema, PaletteGroup, ResolveRefOptions, RunView } from '../types';
import type { AddNodeOptions, FlowPosition, FlowStudioHandle, StudioCommand, StudioCommandResult, StudioLayout } from './commands';
import { RenderHookContext, StudioViewContext, type ConnectFrom } from './context';
import { Inspector } from './Inspector';
import { DRAG_MIME, Palette } from './Palette';
import { StudioNode } from './StudioNode';
import { Toolbar } from './Toolbar';
import { useStudio } from './useStudio';

export interface FlowStudioProps {
  catalog: NodeTypeSchema[];
  value: GraphV2;
  /** Every edit, as a new graph. Optional since 3.1 (a canvas-only host may listen to `onGraphChange` alone). */
  onChange?: (g: GraphV2) => void;
  renderers?: Record<string, FieldRenderer>;
  readOnly?: boolean;
  run?: RunView;
  orientation?: 'LR' | 'TB';
  labels?: Partial<StudioLabels>;
  onSelectNode?: (id: string | null) => void;
  /** Options of `ref` condition fields, by `refType` and search text. */
  resolveRefOptions?: ResolveRefOptions;

  /** 3.1 — Finger-friendly canvas: 44 px port targets, two-tap connect, pinch/pan, no hover needed. */
  touchMode?: boolean;
  /** 3.1 — `canvas` hides the built-in toolbar, palette and inspector (default `full`). */
  layout?: StudioLayout;
  /** 3.1 — Same graphs as `onChange`; a top-level, serializable-argument callback for bridged hosts. */
  onGraphChange?: (graph: GraphV2) => void;
  /**
   * 3.1 — Double-tap (double-click) on an empty spot of the canvas: the host opens its own palette.
   * `position` is in canvas coordinates; `afterNodeId` is the node selected before the tap, if any.
   */
  onRequestAddNode?: (position: FlowPosition, afterNodeId: string | null) => void;
  /** 3.1 — Selection driven by the host: a change selects that node (`null` clears). */
  selectedNodeId?: string | null;
  /** 3.1 — Serializable commands, each run once per `id` (alternative to the `ref` handle). */
  commands?: StudioCommand[];
  /** 3.1 — Outcome of each command of `commands`. */
  onCommandResult?: (result: StudioCommandResult) => void;
  /** 3.1 — Changing it restarts the undo history (another graph was opened). */
  historyKey?: string | number;
  /** 3.1 — Imperative handle: add, update, select, fit view, undo/redo, auto-layout. */
  ref?: Ref<FlowStudioHandle>;
  /**
   * 3.2 — Palette sections in order (e.g. When / If / AI / Actions / Response): catalog entries
   * whose `group` is one of these ids go there, the others stay in their category section.
   */
  paletteGroups?: PaletteGroup[];
}

/** Internal extension points (tests, run overlay); not part of the public contract. */
interface InternalProps {
  __onNodeRender?: (id: string) => void;
  __overlay?: RunOverlay;
}

const nodeTypes = { studio: StudioNode };
const NODE_GAP = 140;
const NODE_BOX = { w: 240, h: 84 };

/** Moves `p` down (LR) or right (TB) until it does not cover an existing node. */
function freeSpot(p: { x: number; y: number }, g: GraphV2, orientation: 'LR' | 'TB'): { x: number; y: number } {
  const spot = { ...p };
  const taken = g.nodes.map((n, i) => n.position ?? gridPosition(i));
  for (let guard = 0; guard < 200 && taken.some((t) => Math.abs(t.x - spot.x) < NODE_BOX.w + 16 && Math.abs(t.y - spot.y) < NODE_BOX.h + 16); guard++) {
    if (orientation === 'LR') spot.y += NODE_BOX.h + 40;
    else spot.x += NODE_BOX.w + 40;
  }

  return spot;
}

function defaultsOf(schema: JSONSchema): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, p] of Object.entries(schema.properties ?? {})) {
    if (p.default !== undefined) out[k] = structuredClone(p.default);
  }

  return out;
}

/** Ports to draw for a node whose type is unknown: whatever its wires use. */
function fallbackPorts(g: GraphV2, id: string) {
  return {
    inputs: [...new Set(g.connections.filter((c) => c.targetNodeId === id).map((c) => c.targetPortKey))],
    outputs: [...new Set(g.connections.filter((c) => c.sourceNodeId === id).map((c) => c.sourcePortKey))],
  };
}

type Cached = { node: GraphNodeV2; schema: NodeTypeSchema | null; paint: unknown; ports: string; flow: StudioFlowNode };

/**
 * Builds xyflow nodes reusing the previous object whenever the graph node,
 * its schema and its run paint are unchanged, so xyflow re-renders only the
 * nodes that actually changed. UI-only fields (selection, measures) survive.
 */
function syncNodes(g: GraphV2, catalog: Map<string, NodeTypeSchema>, overlay: RunOverlay | undefined, prev: StudioFlowNode[], cache: Map<string, Cached>): StudioFlowNode[] {
  const prevById = new Map(prev.map((n) => [n.id, n]));
  const seen = new Set<string>();

  const next = g.nodes.map((node, i) => {
    seen.add(node.id);
    const schema = catalog.get(node.type) ?? null;
    const paint = overlay?.nodes.get(node.id);
    const ports = schema ? '' : JSON.stringify(fallbackPorts(g, node.id));
    const hit = cache.get(node.id);
    const old = prevById.get(node.id);

    if (hit && hit.node === node && hit.schema === schema && hit.paint === paint && hit.ports === ports && old) {
      return old;
    }

    const data: StudioFlowNode['data'] = { node, schema };
    if (!schema) data.fallbackPorts = JSON.parse(ports);
    if (overlay) {
      data.status = paint?.status ?? 'not_reached';
      data.onPath = paint?.onPath ?? false;
    }

    const flow: StudioFlowNode = {
      ...(old ?? {}),
      id: node.id,
      type: 'studio',
      position: node.position ?? gridPosition(i),
      data,
    };
    cache.set(node.id, { node, schema, paint, ports, flow });

    return flow;
  });

  for (const id of cache.keys()) if (!seen.has(id)) cache.delete(id);

  return next;
}


/** Returns `nodes` with only `id` selected when `id` is not selected yet; the same array otherwise. */
function markSelected(nodes: StudioFlowNode[], id: string | null | undefined): StudioFlowNode[] {
  if (id === undefined) return nodes;
  const wrong = nodes.some((n) => (n.id === id) !== Boolean(n.selected));

  return wrong ? nodes.map((n) => ((n.id === id) === Boolean(n.selected) ? n : { ...n, selected: n.id === id })) : nodes;
}

const DOUBLE_TAP_MS = 400;
const DOUBLE_TAP_PX = 30;

function ZoomBadge() {
  const t = useLabels();
  const { zoom } = useViewport();

  return <span className="fs-zoom">{t('canvas.zoom', { percent: Math.round(zoom * 100) })}</span>;
}

/** Publishes the zoom as `--fs-zoom` on the canvas, so touch hit areas stay finger-sized on screen. */
function ZoomVar({ target }: { target: { current: HTMLElement | null } }) {
  const zoom = useStore((s) => s.transform[2]);
  useLayoutEffect(() => {
    target.current?.style.setProperty('--fs-zoom', String(zoom));
  }, [target, zoom]);

  return null;
}

type StudioProps = Omit<FlowStudioProps, 'ref'> & InternalProps & { handleRef?: Ref<FlowStudioHandle> | undefined };

function Studio({
  catalog,
  value,
  onChange,
  onGraphChange,
  renderers = {},
  readOnly = false,
  orientation = 'LR',
  onSelectNode,
  touchMode = false,
  layout = 'full',
  onRequestAddNode,
  selectedNodeId,
  commands,
  onCommandResult,
  historyKey,
  handleRef,
  paletteGroups,
  __onNodeRender,
  __overlay,
}: StudioProps) {
  const t = useLabels();
  const flow = useReactFlow();
  const store = useStoreApi();
  const wrapper = useRef<HTMLDivElement>(null);
  const canvasOnly = layout === 'canvas';

  const emitOut = useCallback(
    (g: GraphV2) => {
      onChange?.(g);
      onGraphChange?.(g);
    },
    [onChange, onGraphChange],
  );
  // Canvas-only hosts may not echo every graph back: the Studio keeps its own working copy.
  const studio = useStudio(value, emitOut, { historyKey, workingCopy: canvasOnly });
  const graph = canvasOnly ? studio.present : value;
  const { latest } = studio;

  const catalogMap = useMemo(() => new Map(catalog.map((s) => [s.type, s])), [catalog]);
  const renderHook = useRef(__onNodeRender);
  useLayoutEffect(() => {
    renderHook.current = __onNodeRender;
  }, [__onNodeRender]);

  // ---- nodes: local xyflow state synced from the graph ----
  const [cache] = useState(() => new Map<string, Cached>());
  const [nodes, setNodes] = useState<StudioFlowNode[]>(() => syncNodes(graph, catalogMap, __overlay, [], cache));
  const [synced, setSynced] = useState({ graph, catalogMap, __overlay });
  if (synced.graph !== graph || synced.catalogMap !== catalogMap || synced.__overlay !== __overlay) {
    setSynced({ graph, catalogMap, __overlay });
    setNodes((prev) => syncNodes(graph, catalogMap, __overlay, prev, cache));
  }

  // ---- orientation: handles move (Left/Right <-> Top/Bottom) without the node changing size, so xyflow
  // would keep the old handle bounds and route the wires out of the sides. Re-measure every node.
  const updateNodeInternals = useUpdateNodeInternals();
  const measuredOrientation = useRef(orientation);
  useEffect(() => {
    if (measuredOrientation.current === orientation) return;
    measuredOrientation.current = orientation;
    updateNodeInternals(nodes.map((n) => n.id));
  }, [orientation, nodes, updateNodeInternals]);

  // ---- edges: derived, with local selection ----
  const [selectedEdges, setSelectedEdges] = useState<Set<string>>(() => new Set());
  const edges = useMemo<StudioFlowEdge[]>(
    () => graph.connections.map((c) => {
      const e = toFlowEdge(c, __overlay);
      return selectedEdges.has(e.id) ? { ...e, selected: true } : e;
    }),
    [graph.connections, __overlay, selectedEdges],
  );

  // ---- selection ----
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedNode = selectedId ? (graph.nodes.find((n) => n.id === selectedId) ?? null) : null;
  const notifySelect = useRef(onSelectNode);
  useLayoutEffect(() => {
    notifySelect.current = onSelectNode;
  }, [onSelectNode]);
  const lastSelected = useRef<string | null>(null);
  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    if (lastSelected.current !== id) {
      lastSelected.current = id;
      notifySelect.current?.(id);
    }
  }, []);
  // Selections made from code reach the host too, once committed.
  useEffect(() => {
    if (lastSelected.current !== selectedId) {
      lastSelected.current = selectedId;
      notifySelect.current?.(selectedId);
    }
  }, [selectedId]);

  const onSelectionChange = useCallback(({ nodes: picked }: OnSelectionChangeParams) => select(picked[0]?.id ?? null), [select]);

  // Selection from code (host prop, command, new node): applied once the node is on the canvas.
  const [pendingSelect, setPendingSelect] = useState<string | null | undefined>(undefined);
  const [syncedSelection, setSyncedSelection] = useState(selectedNodeId);
  if (syncedSelection !== selectedNodeId) {
    setSyncedSelection(selectedNodeId);
    if (selectedNodeId !== undefined) setPendingSelect(selectedNodeId);
  }
  if (pendingSelect !== undefined && (pendingSelect === null || graph.nodes.some((n) => n.id === pendingSelect))) {
    setPendingSelect(undefined);
    setSelectedId(pendingSelect);
    setNodes((prev) => markSelected(prev, pendingSelect));
    if (pendingSelect === null) setSelectedEdges(new Set());
  }

  // ---- ephemeral announcements (refused wires, touch feedback) ----
  const [announce, setAnnounce] = useState('');
  useEffect(() => {
    if (announce === '') return;
    const timer = setTimeout(() => setAnnounce(''), 4000);
    return () => clearTimeout(timer);
  }, [announce]);

  // ---- edits ----
  const onNodesChange = useCallback(
    (changes: NodeChange<StudioFlowNode>[]) => {
      // Removals go through onDelete so they become one graph edit.
      setNodes((prev) => applyNodeChanges(changes.filter((c) => c.type !== 'remove'), prev));
    },
    [],
  );

  const onEdgesChange = useCallback((changes: EdgeChange<StudioFlowEdge>[]) => {
    const picks = changes.filter((c) => c.type === 'select');
    if (picks.length === 0) return;
    setSelectedEdges((prev) => {
      const next = new Set(prev);
      for (const c of picks) {
        if (c.selected) next.add(c.id);
        else next.delete(c.id);
      }
      return next;
    });
  }, []);

  const onNodeDragStop = useCallback(
    (_: unknown, node: StudioFlowNode, dragged: StudioFlowNode[] = [node]) => {
      let g = studio.latest.current;
      for (const n of dragged) g = moveNode(g, n.id, { x: Math.round(n.position.x), y: Math.round(n.position.y) });
      if (g !== studio.latest.current) studio.emit(g, `move:${dragged.map((n) => n.id).join(',')}`);
    },
    [studio],
  );

  const remove = useCallback(
    (ids: string[], cut: GraphConnectionV2[] = []) => {
      let g = removeNodes(studio.latest.current, ids);
      for (const c of cut) g = disconnect(g, c);
      if (selectedId !== null && ids.includes(selectedId)) select(null);
      setSelectedEdges(new Set());
      if (g !== studio.latest.current) studio.emit(g);
    },
    [studio, selectedId, select],
  );

  const onDelete = useCallback(
    ({ nodes: gone, edges: cut }: { nodes: StudioFlowNode[]; edges: StudioFlowEdge[] }) => {
      remove(
        gone.map((n) => n.id),
        cut.map((e) => ({ sourceNodeId: e.source, sourcePortKey: e.sourceHandle ?? '', targetNodeId: e.target, targetPortKey: e.targetHandle ?? '' })),
      );
    },
    [remove],
  );

  const wire = useCallback(
    (c: GraphConnectionV2): boolean => {
      const result = connect(studio.latest.current, c, catalogMap);
      if ('error' in result) {
        setAnnounce(t(`canvas.connectRefused.${result.error satisfies ConnectError}`));
        return false;
      }
      studio.emit(result.graph);
      if (touchMode) setAnnounce(t('canvas.connected'));
      return true;
    },
    [studio, catalogMap, t, touchMode],
  );

  const onConnect = useCallback(
    (c: Connection) => void wire({ sourceNodeId: c.source, sourcePortKey: c.sourceHandle ?? '', targetNodeId: c.target, targetPortKey: c.targetHandle ?? '' }),
    [wire],
  );

  const add = useCallback(
    (type: string, options: AddNodeOptions = {}): string | null => {
      const schema = catalogMap.get(type);
      if (readOnly || !schema || schema.disabledReason) return null;
      const g0 = studio.latest.current;
      const at = options.position;
      const anchor = options.after !== undefined ? g0.nodes.find((n) => n.id === options.after) : selectedId ? g0.nodes.find((n) => n.id === selectedId) : undefined;
      let position = at;
      if (!position) {
        const anchorAt = anchor ? (anchor.position ?? gridPosition(g0.nodes.indexOf(anchor))) : undefined;
        const downstream = options.after !== undefined;
        if (anchorAt) {
          // Beside the selected node (palette), or one step downstream of `after`.
          position = (orientation === 'LR') !== downstream ? { x: anchorAt.x, y: anchorAt.y + NODE_GAP } : { x: anchorAt.x + 300, y: anchorAt.y };
        } else {
          const box = wrapper.current?.getBoundingClientRect();
          position = flow.screenToFlowPosition({ x: (box?.left ?? 0) + (box?.width ?? 0) / 2, y: (box?.top ?? 0) + (box?.height ?? 0) / 2 });
        }
      }
      const spot = at ? position : freeSpot(position, g0, orientation);
      const added = addNode(g0, type, { x: Math.round(spot.x), y: Math.round(spot.y) }, defaultsOf(schema.configSchema));
      let g = added.graph;

      // `after`: wire the anchor's first free output to the new node's first input.
      const anchorSchema = options.after !== undefined && anchor ? catalogMap.get(anchor.type) : undefined;
      const input = inputPortKeys(schema)[0];
      if (anchor && anchorSchema && input !== undefined) {
        const free = outputPortKeys(anchorSchema).find((p) => !g.connections.some((c) => c.sourceNodeId === anchor.id && c.sourcePortKey === p));
        if (free !== undefined) {
          const wired = connect(g, { sourceNodeId: anchor.id, sourcePortKey: free, targetNodeId: added.id, targetPortKey: input }, catalogMap);
          if ('graph' in wired) g = wired.graph;
        }
      }

      studio.emit(g);
      if (options.select) setPendingSelect(added.id);

      return added.id;
    },
    [catalogMap, selectedId, studio, orientation, flow, readOnly],
  );

  const onDragOver = useCallback((e: DragEvent) => {
    if (e.dataTransfer.types.includes(DRAG_MIME)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  }, []);

  const onDrop = useCallback(
    (e: DragEvent) => {
      const type = e.dataTransfer.getData(DRAG_MIME);
      if (!type) return;
      e.preventDefault();
      add(type, { position: flow.screenToFlowPosition({ x: e.clientX, y: e.clientY }) });
    },
    [add, flow],
  );

  const onConfig = useCallback(
    (id: string, config: Record<string, unknown>) => {
      // Host controls are not covered by <fieldset disabled>: read-only never emits.
      if (readOnly) return;
      if (!studio.latest.current.nodes.some((n) => n.id === id)) return;
      studio.emit(updateConfig(studio.latest.current, id, config), `config:${id}`);
    },
    [studio, readOnly],
  );

  const onLayout = useCallback(async () => {
    const laid = await layoutGraph(studio.latest.current, orientation, catalogMap);
    studio.emit(laid);
    requestAnimationFrame(() => void flow.fitView({ padding: 0.15 }));
  }, [studio, orientation, catalogMap, flow]);

  // ---- two-tap connect (touch) ----
  const clickStart = useStore((s) => s.connectionClickStartHandle);
  const connectFrom = useMemo<ConnectFrom | null>(
    () => (clickStart ? { nodeId: clickStart.nodeId, handleId: clickStart.id ?? null, type: clickStart.type } : null),
    [clickStart],
  );
  const cancelConnect = useCallback(() => store.setState({ connectionClickStartHandle: null }), [store]);

  const onClickConnectStart = useCallback(
    (_: unknown, { nodeId, handleId, handleType }: { nodeId: string | null; handleId: string | null; handleType: 'source' | 'target' | null }) => {
      if (!touchMode || handleType !== 'source') return;
      const taken = latest.current.connections.some((c) => c.sourceNodeId === nodeId && c.sourcePortKey === (handleId ?? ''));
      if (taken) {
        setAnnounce(t('canvas.connectRefused.output_taken'));
        // xyflow stores the start handle right after this callback.
        queueMicrotask(cancelConnect);
      }
    },
    [touchMode, latest, t, cancelConnect],
  );

  /** Second tap on a node body: wire to its first input (or from its first free output). */
  const onNodeClick = useCallback(
    (e: ReactMouseEvent, node: StudioFlowNode) => {
      // A tap on a port is handled by xyflow itself (and just started or ended the connection).
      if ((e.target as Element).closest('.react-flow__handle')) return;
      const start = store.getState().connectionClickStartHandle;
      if (!start || readOnly) return;
      cancelConnect();
      if (start.nodeId === node.id) return;
      const schema = catalogMap.get(node.data.node.type);
      if (!schema) {
        setAnnounce(t('canvas.connectRefused.unknown_port'));
        return;
      }
      if (start.type === 'source') {
        const input = inputPortKeys(schema)[0];
        if (input === undefined) setAnnounce(t('canvas.connectRefused.unknown_port'));
        else wire({ sourceNodeId: start.nodeId, sourcePortKey: start.id ?? '', targetNodeId: node.id, targetPortKey: input });
      } else {
        const outputs = outputPortKeys(schema);
        const free = outputs.find((p) => !latest.current.connections.some((c) => c.sourceNodeId === node.id && c.sourcePortKey === p)) ?? outputs[0];
        if (free === undefined) setAnnounce(t('canvas.connectRefused.unknown_port'));
        else wire({ sourceNodeId: node.id, sourcePortKey: free, targetNodeId: start.nodeId, targetPortKey: start.id ?? '' });
      }
    },
    [store, readOnly, cancelConnect, catalogMap, t, wire, latest],
  );

  // ---- double tap on the background: the host's palette ----
  const lastTap = useRef<{ at: number; x: number; y: number; after: string | null } | null>(null);
  const requestAdd = useRef(onRequestAddNode);
  useLayoutEffect(() => {
    requestAdd.current = onRequestAddNode;
  }, [onRequestAddNode]);
  const onPaneClick = useCallback(
    (e: ReactMouseEvent) => {
      if (!requestAdd.current || readOnly) return;
      const now = e.timeStamp;
      const prev = lastTap.current;
      if (prev && now - prev.at < DOUBLE_TAP_MS && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < DOUBLE_TAP_PX) {
        lastTap.current = null;
        const p = flow.screenToFlowPosition({ x: e.clientX, y: e.clientY });
        requestAdd.current({ x: Math.round(p.x), y: Math.round(p.y) }, prev.after);
        return;
      }
      lastTap.current = { at: now, x: e.clientX, y: e.clientY, after: selectedId };
    },
    [readOnly, flow, selectedId],
  );

  // ---- imperative API: ref handle and serializable commands ----
  const handle = useMemo<FlowStudioHandle>(
    () => ({
      addNode: (nodeType, options) => add(nodeType, options),
      updateNodeConfig: (nodeId, config) => onConfig(nodeId, config),
      removeNodes: (nodeIds) => {
        if (!readOnly) remove(nodeIds);
      },
      selectNode: (nodeId) => setPendingSelect(nodeId),
      fitView: () => void flow.fitView({ padding: 0.15 }),
      undo: () => {
        if (!readOnly) studio.undo();
      },
      redo: () => {
        if (!readOnly) studio.redo();
      },
      autoLayout: () => (readOnly ? Promise.resolve() : onLayout()),
      cancelConnect,
      getGraph: () => latest.current,
    }),
    [add, onConfig, readOnly, remove, flow, studio, latest, onLayout, cancelConnect],
  );
  useImperativeHandle(handleRef, () => handle, [handle]);

  const done = useRef(new Set<string | number>());
  const commandResult = useRef(onCommandResult);
  useLayoutEffect(() => {
    commandResult.current = onCommandResult;
  }, [onCommandResult]);
  useEffect(() => {
    for (const c of commands ?? []) {
      if (done.current.has(c.id)) continue;
      done.current.add(c.id);
      let result: StudioCommandResult = { id: c.id, type: c.type, ok: true };
      switch (c.type) {
        case 'addNode': {
          const { id: _id, type: _type, nodeType, ...options } = c;
          const nodeId = handle.addNode(nodeType, options);
          result = { ...result, ok: nodeId !== null, nodeId };
          break;
        }
        case 'updateNodeConfig':
          result.ok = !readOnly && studio.latest.current.nodes.some((n) => n.id === c.nodeId);
          handle.updateNodeConfig(c.nodeId, c.config);
          break;
        case 'removeNodes':
          result.ok = !readOnly;
          handle.removeNodes(c.nodeIds);
          break;
        case 'selectNode':
          handle.selectNode(c.nodeId);
          break;
        case 'fitView':
          handle.fitView();
          break;
        case 'undo':
          result.ok = !readOnly && studio.canUndo;
          handle.undo();
          break;
        case 'redo':
          result.ok = !readOnly && studio.canRedo;
          handle.redo();
          break;
        case 'autoLayout':
          result.ok = !readOnly;
          void handle.autoLayout();
          break;
        case 'cancelConnect':
          handle.cancelConnect();
          break;
      }
      commandResult.current?.(result);
    }
  }, [commands, handle, readOnly, studio]);

  const onKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cancelConnect();
        setNodes((prev) => prev.map((n) => (n.selected ? { ...n, selected: false } : n)));
        setSelectedEdges(new Set());
        select(null);
        return;
      }
      if (readOnly) return;
      const target = e.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) studio.redo();
        else studio.undo();
      } else if (mod && key === 'y') {
        e.preventDefault();
        studio.redo();
      }
    },
    [readOnly, studio, select, cancelConnect],
  );

  const view = useMemo(() => ({ orientation, readOnly, touch: touchMode, connectFrom }), [orientation, readOnly, touchMode, connectFrom]);

  const pendingLabel = useMemo(() => {
    if (!connectFrom) return '';
    const from = graph.nodes.find((n) => n.id === connectFrom.nodeId);
    const schema = from ? catalogMap.get(from.type) : undefined;
    const ports = connectFrom.type === 'source' ? schema?.outputs : schema?.inputs;
    const port = ports?.find((p) => p.id === connectFrom.handleId);

    return port?.label ?? schema?.label ?? connectFrom.handleId ?? '';
  }, [connectFrom, graph.nodes, catalogMap]);

  const classes = ['fs-root', 'fs-studio'];
  if (readOnly) classes.push('fs-studio--readonly');
  if (canvasOnly) classes.push('fs-studio--canvas');
  if (touchMode) classes.push('fs-studio--touch');
  if (connectFrom) classes.push('fs-studio--connecting');

  return (
    <StudioViewContext.Provider value={view}>
      <RenderHookContext.Provider value={renderHook}>
        <div className={classes.join(' ')} data-fs-orientation={orientation} data-fs-layout={layout} data-fs-connecting={connectFrom?.type} onKeyDown={onKeyDown}>
          {canvasOnly ? null : (
            <Toolbar readOnly={readOnly} canUndo={studio.canUndo} canRedo={studio.canRedo} orientation={orientation} onUndo={studio.undo} onRedo={studio.redo} onLayout={() => void onLayout()} />
          )}
          <div className="fs-studio__body">
            {readOnly || canvasOnly ? null : <Palette catalog={catalog} groups={paletteGroups} onAdd={(type) => void add(type)} />}
            <div className="fs-canvas" ref={wrapper} aria-label={t('canvas.label')} role="region" onDragOver={onDragOver} onDrop={onDrop}>
              <ReactFlow<StudioFlowNode, StudioFlowEdge>
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onSelectionChange={onSelectionChange}
                onNodeDragStop={onNodeDragStop}
                onNodeClick={onNodeClick}
                onPaneClick={onPaneClick}
                onClickConnectStart={onClickConnectStart}
                onDelete={onDelete}
                onConnect={onConnect}
                nodesDraggable={!readOnly}
                nodesConnectable={!readOnly}
                edgesFocusable={!readOnly}
                deleteKeyCode={readOnly ? null : ['Delete', 'Backspace']}
                defaultEdgeOptions={{ type: 'smoothstep' }}
                connectOnClick
                zoomOnPinch
                panOnDrag
                zoomOnDoubleClick={!touchMode && !onRequestAddNode}
                selectionKeyCode={touchMode ? null : 'Shift'}
                nodeDragThreshold={touchMode ? 8 : 1}
                connectionRadius={touchMode ? 44 : 20}
                fitView
                fitViewOptions={{ padding: 0.15 }}
                minZoom={0.2}
                maxZoom={2}
                proOptions={{ hideAttribution: true }}
              >
                {touchMode ? <ZoomVar target={wrapper} /> : null}
                <Background variant={BackgroundVariant.Dots} gap={18} size={1.2} />
                <Controls showInteractive={false} aria-label={t('canvas.label')} />
                {touchMode ? null : (
                  <MiniMap pannable zoomable ariaLabel={t('canvas.minimap')} nodeClassName={(n) => `fs-mm fs-mm--${(n as StudioFlowNode).data.schema?.category ?? 'unknown'}`} />
                )}
                {connectFrom && touchMode ? (
                  <Panel position="top-center" className="fs-connect-bar">
                    <span>{t('canvas.connectPending', { output: pendingLabel })}</span>
                    <button type="button" className="fs-btn" onClick={cancelConnect}>
                      {t('canvas.connectCancel')}
                    </button>
                  </Panel>
                ) : null}
                <Panel position="bottom-center" className="fs-canvas__hint">
                  <ZoomBadge /> · {readOnly ? t('readOnly.badge') : touchMode ? t('canvas.hintTouch') : t('canvas.hint')}
                </Panel>
              </ReactFlow>
              {graph.nodes.length === 0 ? <p className="fs-canvas__empty">{onRequestAddNode && !readOnly ? t('canvas.emptyTouch') : t('canvas.empty')}</p> : null}
              <div className="fs-sr-live" aria-live="polite" role="status">
                {announce}
              </div>
            </div>
            {canvasOnly ? null : (
              <Inspector
                node={selectedNode}
                graph={graph}
                catalog={catalogMap}
                renderers={renderers}
                readOnly={readOnly}
                onConfig={onConfig}
                onDelete={(id) => remove([id])}
              />
            )}
          </div>
        </div>
      </RenderHookContext.Provider>
    </StudioViewContext.Provider>
  );
}

/** Visual editor of a laravel-flow graph (contract §4). Fully controlled through `value`/`onChange`. */
export function FlowStudio({ labels, run, value, readOnly, resolveRefOptions, __overlay, ref, ...props }: FlowStudioProps & InternalProps): JSX.Element {
  // A run shows the graph it executed, painted, and is never editable.
  const overlay = useMemo(() => (run ? buildRunOverlay(run) : __overlay), [run, __overlay]);

  return (
    <LabelsProvider labels={labels}>
      <RefOptionsContext.Provider value={resolveRefOptions}>
        <ReactFlowProvider>
          <Studio {...props} handleRef={ref} value={run?.graph ?? value} readOnly={run ? true : readOnly} __overlay={overlay} />
        </ReactFlowProvider>
      </RefOptionsContext.Provider>
    </LabelsProvider>
  );
}

export type { AddNodeOptions, FlowPosition, FlowStudioHandle, StudioCommand, StudioCommandResult, StudioLayout };
export { edgeKey };
