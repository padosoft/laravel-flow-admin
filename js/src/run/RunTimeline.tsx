import { useState, type JSX } from 'react';
import { LabelsProvider, useLabels } from '../labels/LabelsContext';
import type { StudioLabels } from '../labels/defaultLabels';
import type { RunNodeView, RunView } from '../types';

export interface RunTimelineProps {
  run: RunView;
  /** Return the request's promise to keep the retry buttons disabled until it settles. */
  onRetry?(fromNodeId?: string): void | Promise<unknown>;
  onRerunNode?(nodeId: string): void | Promise<unknown>;
  labels?: Partial<StudioLabels>;
}

const docLang = (): string | undefined => (typeof document !== 'undefined' && document.documentElement.lang ? document.documentElement.lang : undefined);

/** `<1000 ms` → "N ms", otherwise seconds with one decimal in the document language. */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;

  return `${new Intl.NumberFormat(docLang(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(ms / 1000)} s`;
}

function formatTime(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;

  return new Intl.DateTimeFormat(docLang(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(d);
}

const ran = (n: RunNodeView) => n.status === 'succeeded' || n.status === 'failed' || n.status === 'timed_out';

const UNFINISHED = new Set(['pending', 'queued', 'running', 'paused', 'waiting', 'blocked']);

function Step({ node, onPath, isRoot, canRetry, busy, onRetry, onRerunNode }: { node: RunNodeView; onPath: boolean; isRoot: boolean; canRetry: boolean; busy: boolean; onRetry?: (id?: string) => void; onRerunNode?: (id: string) => void }) {
  const t = useLabels();
  const status = !onPath && node.status === 'pending' ? 'not_reached' : node.status;
  const time = onPath ? formatTime(node.startedAt) : null;
  const meta = onPath
    ? [time, node.durationMs !== null ? t('run.duration', { value: formatDuration(node.durationMs) }) : null, (node.attempts ?? 1) > 1 ? t('run.attempts', { count: node.attempts ?? 0 }) : null].filter(Boolean).join(' · ')
    : t('run.status.notReached');
  // Without a category (no catalog on the server) every node that ran but the trigger may be re-run.
  const rerunnable = canRetry && onRerunNode && ran(node) && (node.category === null ? !isRoot : node.category === 'action');
  const output = node.output && typeof node.output === 'object' ? node.output : null;

  return (
    <li className={`fs-step fs-step--${status}`} data-fs-step={node.id} data-fs-status={status}>
      <div className="fs-step__rail" aria-hidden="true">
        <span className="fs-step__dot" />
        <span className="fs-step__line" />
      </div>
      <div className="fs-step__box">
        <div className="fs-step__head">
          <b className="fs-step__label">{node.label ?? node.type}</b>
          <span className="fs-step__meta">{meta}</span>
        </div>
        <span className="fs-sr-only">{t(status === 'not_reached' ? 'run.status.notReached' : `run.status.${status}`)}</span>
        {onPath ? null : <div className="fs-step__text">{t('run.notOnPath')}</div>}
        {node.summary ? <div className="fs-step__text">{node.summary}</div> : null}
        {node.operationId ? <div className="fs-step__text fs-mono">{node.operationId}</div> : null}
        {node.error ? (
          <div className="fs-step__error" role="alert">
            <b>{t('run.error')}:</b> {node.error}
          </div>
        ) : null}
        {output && Object.keys(output).length > 0 ? (
          <details className="fs-step__output">
            <summary>{t('run.output')}</summary>
            <pre className="fs-mono">{JSON.stringify(Object.fromEntries(Object.entries(output).filter(([k]) => k !== '_truncated')), null, 2)}</pre>
            {output._truncated === true ? <p className="fs-hint">{t('run.truncated')}</p> : null}
          </details>
        ) : null}
        {(canRetry && onRetry && (node.status === 'failed' || node.status === 'timed_out')) || rerunnable ? (
          <div className="fs-step__actions">
            {canRetry && onRetry && (node.status === 'failed' || node.status === 'timed_out') ? (
              <button type="button" className="fs-btn" disabled={busy} onClick={() => onRetry(node.id)}>
                {t('run.retryFromHere')}
              </button>
            ) : null}
            {rerunnable ? (
              <button type="button" className="fs-btn" disabled={busy} onClick={() => onRerunNode(node.id)}>
                {t('run.rerunNode')}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}

function Timeline({ run, onRetry: retry, onRerunNode: rerun }: Omit<RunTimelineProps, 'labels'>) {
  const t = useLabels();
  // One request at a time: no double retries from a double click.
  const [busy, setBusy] = useState(false);
  const guard =
    <A extends unknown[]>(fn: ((...a: A) => void | Promise<unknown>) | undefined) =>
    fn &&
    ((...a: A) => {
      if (busy) return;
      const pending = fn(...a);
      if (pending instanceof Promise) {
        setBusy(true);
        const done = () => setBusy(false);
        void pending.then(done, done);
      }
    });
  const onRetry = guard(retry);
  const onRerunNode = guard(rerun);
  // The core retries only finished runs: no retry buttons while it is still going.
  const canRetry = run.can?.retry === true && !UNFINISHED.has(run.status);
  const byId = new Map(run.nodes.map((n) => [n.id, n]));
  const onPath = run.path.map((id) => byId.get(id)).filter((n): n is RunNodeView => n !== undefined);
  const rest = run.nodes.filter((n) => !run.path.includes(n.id));
  const targets = new Set((run.graph?.connections ?? []).map((c) => c.targetNodeId));
  const isRoot = (id: string) => (run.graph ? !targets.has(id) : run.path[0] === id);

  return (
    <section className="fs-root fs-timeline" aria-label={t('run.label')}>
      {canRetry && onRetry ? (
        <div className="fs-timeline__head">
          <button type="button" className="fs-btn fs-btn--primary" disabled={busy} onClick={() => onRetry()}>
            {t('run.retryAll')}
          </button>
        </div>
      ) : null}
      <ol className="fs-steps">
        {onPath.map((n) => (
          <Step key={n.id} node={n} onPath isRoot={isRoot(n.id)} canRetry={canRetry} busy={busy} onRetry={onRetry} onRerunNode={onRerunNode} />
        ))}
        {rest.map((n) => (
          <Step key={n.id} node={n} onPath={false} isRoot={isRoot(n.id)} canRetry={canRetry} busy={busy} onRetry={onRetry} onRerunNode={onRerunNode} />
        ))}
      </ol>
    </section>
  );
}

/** Step list of a run (mockup 05): path order, durations, errors, retry/rerun. */
export function RunTimeline({ labels, ...rest }: RunTimelineProps): JSX.Element {
  return (
    <LabelsProvider labels={labels}>
      <Timeline {...rest} />
    </LabelsProvider>
  );
}
