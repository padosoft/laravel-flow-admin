import { mockupStudioGraph } from '../fixtures/mockupStudio';
import type { RunNodeView, RunView } from '../types';

const n = (id: string, type: string, category: RunNodeView['category'], status: RunNodeView['status'], extra: Partial<RunNodeView> = {}): RunNodeView => ({
  id,
  type,
  category,
  status,
  startedAt: status === 'pending' ? null : '2026-12-12T11:03:12Z',
  durationMs: status === 'pending' ? null : 4,
  ...extra,
});

/** A failed run over the mockup graph: AI said yes, approval done, notification failed. */
export function failedRun(over: Partial<RunView> = {}): RunView {
  return {
    id: 'run-1',
    status: 'failed',
    definitionName: 'assenze-ai',
    version: 3,
    startedAt: '2026-12-12T11:03:12Z',
    finishedAt: '2026-12-12T11:03:16Z',
    durationMs: 3100,
    path: ['trigger', 'filtro', 'decide', 'approva', 'avvisa'],
    graph: mockupStudioGraph,
    can: { retry: true },
    nodes: [
      n('trigger', 'richiesta.creata', 'trigger', 'succeeded', { label: 'Richiesta creata', durationMs: 0 }),
      n('filtro', 'condizioni', 'condition', 'succeeded', { label: '3 condizioni (E)' }),
      n('decide', 'ai.decide', 'ai', 'succeeded', { label: "Decide l'AI", durationMs: 1900, summary: 'Restano 3 colleghi su 5' }),
      n('approva', 'richiesta.approva', 'action', 'succeeded', { label: 'Approva richiesta', durationMs: 180, operationId: 'op_7Hk2' }),
      n('avvisa', 'notifica', 'action', 'failed', { label: 'Notifica', durationMs: 1000, attempts: 3, error: 'No reachable recipient' }),
      n('conferma', 'chiedi_conferma', 'flow', 'pending', { label: 'Chiedi conferma' }),
      n('proprietario', 'notifica', 'action', 'pending', { label: 'Notifica' }),
    ],
    ...over,
  };
}
