import { FlowStudio, RunTimeline, type GraphV2, type NodeTypeSchema, type RunView } from '@padosoft/flow-studio';
import '@padosoft/flow-studio/style.css';
import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

const API = '/flow-studio/api';
const params = new URLSearchParams(location.search);

async function api<T>(path: string, init?: RequestInit): Promise<{ status: number; body: T }> {
  const res = await fetch(API + path, { ...init, headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...init?.headers } });
  return { status: res.status, body: (await res.json()) as T };
}

type NodeStatus = RunView['nodes'][number]['status'];
const toStatus = (s: string): NodeStatus =>
  s === 'paused' || s === 'blocked' ? 'waiting' : s === 'invalid_input' || s === 'dead_letter' ? 'failed' : (['pending', 'running', 'succeeded', 'failed', 'skipped', 'timed_out'] as string[]).includes(s) ? (s as NodeStatus) : 'pending';

/** Turns a dry-run result into a RunView so the canvas can paint it. */
function dryRunView(graph: GraphV2, result: { runId: string | null; state: string; nodeStates: Record<string, string> }): RunView {
  const nodes = graph.nodes.map((n) => ({ id: n.id, type: n.type, category: null, status: toStatus(result.nodeStates[n.id] ?? 'pending'), startedAt: null, durationMs: null }));
  return {
    id: result.runId ?? 'dry-run',
    status: result.state,
    definitionName: 'dry-run',
    version: null,
    startedAt: null,
    finishedAt: null,
    nodes,
    path: nodes.filter((n) => n.status !== 'pending' && n.status !== 'skipped').map((n) => n.id),
    graph,
  };
}

function DefinitionPage({ id }: { id: string }) {
  const [catalog, setCatalog] = useState<NodeTypeSchema[] | null>(null);
  const [graph, setGraph] = useState<GraphV2 | null>(null);
  const [checksum, setChecksum] = useState('');
  const [draftVersion, setDraftVersion] = useState<number | null>(null);
  const [published, setPublished] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [dry, setDry] = useState<RunView | null>(null);

  useEffect(() => {
    void (async () => {
      const [cat, def] = await Promise.all([
        api<{ nodes: NodeTypeSchema[] }>('/catalog'),
        api<{ definition: { graph: GraphV2; checksum: string; version: number; publishedVersion: number | null } }>(`/definitions/${id}`),
      ]);
      setCatalog(cat.body.nodes);
      setGraph(def.body.definition.graph);
      setChecksum(def.body.definition.checksum);
      setDraftVersion(def.body.definition.version);
      setPublished(def.body.definition.publishedVersion);
    })();
  }, [id]);

  const save = useCallback(async () => {
    const res = await api<{ checksum: string; version: number; code?: string; message?: string }>(`/definitions/${id}/draft`, { method: 'PUT', body: JSON.stringify({ graph, baseChecksum: checksum }) });
    if (res.status !== 200) return setError(`${res.status} ${res.body.code ?? res.body.message ?? ''}`);
    setError('');
    setChecksum(res.body.checksum);
    setDraftVersion(res.body.version);
  }, [id, graph, checksum]);

  const publish = useCallback(async () => {
    const res = await api<{ version: number; message?: string }>(`/definitions/${id}/publish`, { method: 'POST', body: JSON.stringify({ version: draftVersion, checksum }) });
    if (res.status !== 200) return setError(`${res.status} ${res.body.message ?? ''}`);
    setPublished(res.body.version);
  }, [id, draftVersion, checksum]);

  const dryRun = useCallback(async () => {
    const res = await api<{ result: { runId: string | null; state: string; nodeStates: Record<string, string> } }>(`/definitions/${id}/dry-run`, { method: 'POST', body: JSON.stringify({ input: {} }) });
    if (res.status === 200 && graph) setDry(dryRunView(graph, res.body.result));
  }, [id, graph]);

  if (!catalog || !graph) return <p>Loading…</p>;

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <header style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '8px 12px', fontFamily: 'system-ui', fontSize: 14 }}>
        <b>{id}</b>
        <span>
          draft v<span data-testid="draft-version">{draftVersion}</span>
        </span>
        <span>
          published v<span data-testid="published-version">{published ?? '–'}</span>
        </span>
        <button type="button" onClick={() => void save()}>Save draft</button>
        <button type="button" onClick={() => void publish()}>Publish</button>
        <button type="button" onClick={() => void dryRun()}>Dry run</button>
        {dry ? <button type="button" onClick={() => setDry(null)}>Back to editing</button> : null}
        <span data-testid="save-error" role="alert" style={{ color: 'crimson' }}>{error}</span>
      </header>
      <div style={{ flex: 1, minHeight: 0 }}>
        <FlowStudio
          catalog={catalog}
          value={graph}
          onChange={setGraph}
          run={dry ?? undefined}
          readOnly={params.get('readOnly') === '1'}
          orientation={params.get('orientation') === 'TB' ? 'TB' : 'LR'}
        />
      </div>
    </div>
  );
}

function RunPage({ id }: { id: string }) {
  const [run, setRun] = useState<RunView | null>(null);
  const [catalog, setCatalog] = useState<NodeTypeSchema[]>([]);
  const [retried, setRetried] = useState('');

  useEffect(() => {
    void (async () => {
      const runId = id === 'seeded-failed' ? ((await (await fetch('/demo/seeded')).json()) as { failedRunId: string }).failedRunId : id;
      const [cat, res] = await Promise.all([api<{ nodes: NodeTypeSchema[] }>('/catalog'), api<RunView>(`/runs/${runId}`)]);
      setCatalog(cat.body.nodes);
      setRun(res.body);
    })();
  }, [id]);

  if (!run) return <p>Loading…</p>;

  const retry = async (fromNodeId?: string) => {
    const res = await api<{ runId: string }>(`/runs/${run.id}/retry`, { method: 'POST', body: JSON.stringify(fromNodeId ? { fromNodeId } : {}) });
    setRetried(res.body.runId ?? '');
  };
  const rerun = async (nodeId: string) => {
    const res = await api<{ runId: string }>(`/runs/${run.id}/nodes/${nodeId}/rerun`, { method: 'POST', body: '{}' });
    setRetried(res.body.runId ?? '');
  };

  return (
    <div style={{ height: '100%', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 420px' }}>
      <FlowStudio catalog={catalog} value={run.graph!} onChange={() => undefined} run={run} />
      <aside style={{ overflow: 'auto', padding: 16, fontFamily: 'system-ui' }}>
        <p>
          retry run: <span data-testid="retry-run-id">{retried}</span>
        </p>
        <RunTimeline run={run} onRetry={(from) => void retry(from)} onRerunNode={(node) => void rerun(node)} />
      </aside>
    </div>
  );
}

const run = params.get('run');
createRoot(document.getElementById('root')!).render(
  <StrictMode>{run ? <RunPage id={run} /> : <DefinitionPage id={params.get('definition') ?? 'rimborsi'} />}</StrictMode>,
);
