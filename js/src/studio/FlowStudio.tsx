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
  useViewport,
  type Connection,
  type EdgeChange,
  type NodeChange,
  type OnSelectionChangeParams,
} from '@xyflow/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type JSX, type KeyboardEvent } from 'react';
import { edgeKey, gridPosition, toFlowEdge, type StudioFlowEdge, type StudioFlowNode } from '../graph/flowAdapter';
import { addNode, connect, disconnect, moveNode, removeNodes, updateConfig, type ConnectError } from '../graph/ops';
import { LabelsProvider, useLabels } from '../labels/LabelsContext';
import type { StudioLabels } from '../labels/defaultLabels';
import { layoutGraph } from '../layout/autoLayout';
import { buildRunOverlay, type RunOverlay } from '../run/runOverlay';
import { RefOptionsContext } from '../schema/fieldContext';
import type { FieldRenderer, GraphNodeV2, GraphV2, JSONSchema, NodeTypeSchema, ResolveRefOptions, RunView } from '../types';
import { RenderHookContext, StudioViewContext } from './context';
import { Inspector } from './Inspector';
import { DRAG_MIME, Palette } from './Palette';
import { StudioNode } from './StudioNode';
import { Toolbar } from './Toolbar';
import { useStudio } from './useStudio';

export interface FlowStudioProps {
  catalog: NodeTypeSchema[];
  value: GraphV2;
  onChange: (g: GraphV2) => void;
  renderers?: Record<string, FieldRenderer>;
  readOnly?: boolean;
  run?: RunView;
  orientation?: 'LR' | 'TB';
  labels?: Partial<StudioLabels>;
  onSelectNode?: (id: string | null) => void;
  /** Options of `ref` condition fields, by `refType` and search text. */
  resolveRefOptions?: ResolveRefOptions;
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

function ZoomBadge() {
  const t = useLabels();
  const { zoom } = useViewport();

  return <span className="fs-zoom">{t('canvas.zoom', { percent: Math.round(zoom * 100) })}</span>;
}

function Studio({ catalog, value, onChange, renderers = {}, readOnly = false, orientation = 'LR', onSelectNode, __onNodeRender, __overlay }: FlowStudioProps & InternalProps) {
  const t = useLabels();
  const flow = useReactFlow();
  const wrapper = useRef<HTMLDivElement>(null);
  const studio = useStudio(value, onChange);
  const catalogMap = useMemo(() => new Map(catalog.map((s) => [s.type, s])), [catalog]);
  const renderHook = useRef(__onNodeRender);
  useLayoutEffect(() => {
    renderHook.current = __onNodeRender;
  }, [__onNodeRender]);

  // ---- nodes: local xyflow state synced from the controlled graph ----
  const [cache] = useState(() => new Map<string, Cached>());
  const [nodes, setNodes] = useState<StudioFlowNode[]>(() => syncNodes(value, catalogMap, __overlay, [], cache));
  const [synced, setSynced] = useState({ value, catalogMap, __overlay });
  if (synced.value !== value || synced.catalogMap !== catalogMap || synced.__overlay !== __overlay) {
    setSynced({ value, catalogMap, __overlay });
    setNodes((prev) => syncNodes(value, catalogMap, __overlay, prev, cache));
  }

  // ---- edges: derived, with local selection ----
  const [selectedEdges, setSelectedEdges] = useState<Set<string>>(() => new Set());
  const edges = useMemo<StudioFlowEdge[]>(
    () => value.connections.map((c) => {
      const e = toFlowEdge(c, __overlay);
      return selectedEdges.has(e.id) ? { ...e, selected: true } : e;
    }),
    [value.connections, __overlay, selectedEdges],
  );

  // ---- selection ----
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedNode = selectedId ? (value.nodes.find((n) => n.id === selectedId) ?? null) : null;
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

  const onSelectionChange = useCallback(({ nodes: picked }: OnSelectionChangeParams) => select(picked[0]?.id ?? null), [select]);

  // ---- ephemeral announcements (refused wires) ----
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

  const onDelete = useCallback(
    ({ nodes: gone, edges: cut }: { nodes: StudioFlowNode[]; edges: StudioFlowEdge[] }) => {
      let g = removeNodes(studio.latest.current, gone.map((n) => n.id));
      for (const e of cut) {
        g = disconnect(g, { sourceNodeId: e.source, sourcePortKey: e.sourceHandle ?? '', targetNodeId: e.target, targetPortKey: e.targetHandle ?? '' });
      }
      if (gone.some((n) => n.id === selectedId)) select(null);
      setSelectedEdges(new Set());
      studio.emit(g);
    },
    [studio, selectedId, select],
  );

  const onConnect = useCallback(
    (c: Connection) => {
      const result = connect(
        studio.latest.current,
        { sourceNodeId: c.source, sourcePortKey: c.sourceHandle ?? '', targetNodeId: c.target, targetPortKey: c.targetHandle ?? '' },
        catalogMap,
      );
      if ('error' in result) {
        setAnnounce(t(`canvas.connectRefused.${result.error satisfies ConnectError}`));
        return;
      }
      studio.emit(result.graph);
    },
    [studio, catalogMap, t],
  );

  const add = useCallback(
    (type: string, at?: { x: number; y: number }) => {
      const schema = catalogMap.get(type);
      if (!schema || schema.disabledReason) return;
      let position = at;
      if (!position) {
        const anchor = selectedId ? studio.latest.current.nodes.find((n) => n.id === selectedId) : undefined;
        if (anchor?.position) {
          position = orientation === 'LR' ? { x: anchor.position.x, y: anchor.position.y + NODE_GAP } : { x: anchor.position.x + 300, y: anchor.position.y };
        } else {
          const box = wrapper.current?.getBoundingClientRect();
          position = flow.screenToFlowPosition({ x: (box?.left ?? 0) + (box?.width ?? 0) / 2, y: (box?.top ?? 0) + (box?.height ?? 0) / 2 });
        }
      }
      const spot = at ? position : freeSpot(position, studio.latest.current, orientation);
      const { graph } = addNode(studio.latest.current, type, { x: Math.round(spot.x), y: Math.round(spot.y) }, defaultsOf(schema.configSchema));
      studio.emit(graph);
    },
    [catalogMap, selectedId, studio, orientation, flow],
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
      add(type, flow.screenToFlowPosition({ x: e.clientX, y: e.clientY }));
    },
    [add, flow],
  );

  const onConfig = useCallback(
    (id: string, config: Record<string, unknown>) => {
      // Host controls are not covered by <fieldset disabled>: read-only never emits.
      if (readOnly) return;
      studio.emit(updateConfig(studio.latest.current, id, config), `config:${id}`);
    },
    [studio, readOnly],
  );

  const onLayout = useCallback(async () => {
    const laid = await layoutGraph(studio.latest.current, orientation, catalogMap);
    studio.emit(laid);
    requestAnimationFrame(() => void flow.fitView({ padding: 0.15 }));
  }, [studio, orientation, catalogMap, flow]);

  const onKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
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
    [readOnly, studio, select],
  );

  const view = useMemo(() => ({ orientation, readOnly }), [orientation, readOnly]);

  return (
    <StudioViewContext.Provider value={view}>
      <RenderHookContext.Provider value={renderHook}>
        <div className={`fs-root fs-studio${readOnly ? ' fs-studio--readonly' : ''}`} data-fs-orientation={orientation} onKeyDown={onKeyDown}>
          <Toolbar readOnly={readOnly} canUndo={studio.canUndo} canRedo={studio.canRedo} orientation={orientation} onUndo={studio.undo} onRedo={studio.redo} onLayout={() => void onLayout()} />
          <div className="fs-studio__body">
            {readOnly ? null : <Palette catalog={catalog} onAdd={add} />}
            <div className="fs-canvas" ref={wrapper} aria-label={t('canvas.label')} role="region" onDragOver={onDragOver} onDrop={onDrop}>
              <ReactFlow<StudioFlowNode, StudioFlowEdge>
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onSelectionChange={onSelectionChange}
                onNodeDragStop={onNodeDragStop}
                onDelete={onDelete}
                onConnect={onConnect}
                nodesDraggable={!readOnly}
                nodesConnectable={!readOnly}
                edgesFocusable={!readOnly}
                deleteKeyCode={readOnly ? null : ['Delete', 'Backspace']}
                defaultEdgeOptions={{ type: 'smoothstep' }}
                fitView
                fitViewOptions={{ padding: 0.15 }}
                minZoom={0.2}
                maxZoom={2}
                proOptions={{ hideAttribution: true }}
              >
                <Background variant={BackgroundVariant.Dots} gap={18} size={1.2} />
                <Controls showInteractive={false} aria-label={t('canvas.label')} />
                <MiniMap pannable zoomable ariaLabel={t('canvas.minimap')} nodeClassName={(n) => `fs-mm fs-mm--${(n as StudioFlowNode).data.schema?.category ?? 'unknown'}`} />
                <Panel position="bottom-center" className="fs-canvas__hint">
                  <ZoomBadge /> · {readOnly ? t('readOnly.badge') : t('canvas.hint')}
                </Panel>
              </ReactFlow>
              {value.nodes.length === 0 ? <p className="fs-canvas__empty">{t('canvas.empty')}</p> : null}
              <div className="fs-sr-live" aria-live="polite" role="status">
                {announce}
              </div>
            </div>
            <Inspector
              node={selectedNode}
              graph={value}
              catalog={catalogMap}
              renderers={renderers}
              readOnly={readOnly}
              onConfig={onConfig}
              onDelete={(id) => {
                select(null);
                studio.emit(removeNodes(studio.latest.current, [id]));
              }}
            />
          </div>
        </div>
      </RenderHookContext.Provider>
    </StudioViewContext.Provider>
  );
}

/** Visual editor of a laravel-flow graph (contract §4). Fully controlled through `value`/`onChange`. */
export function FlowStudio({ labels, run, value, readOnly, resolveRefOptions, __overlay, ...props }: FlowStudioProps & InternalProps): JSX.Element {
  // A run shows the graph it executed, painted, and is never editable.
  const overlay = useMemo(() => (run ? buildRunOverlay(run) : __overlay), [run, __overlay]);

  return (
    <LabelsProvider labels={labels}>
      <RefOptionsContext.Provider value={resolveRefOptions}>
        <ReactFlowProvider>
          <Studio {...props} value={run?.graph ?? value} readOnly={run ? true : readOnly} __overlay={overlay} />
        </ReactFlowProvider>
      </RefOptionsContext.Provider>
    </LabelsProvider>
  );
}

export { edgeKey };
