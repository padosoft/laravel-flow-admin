import type { RunView } from '../types';
import { mockupStudioGraph } from './mockupStudio';

/** The failed run of mockup 05 (fictitious data): the AI said yes, the final notification failed. */
export const mockupRun: RunView = {
  id: 'E-18397',
  status: 'failed',
  definitionName: "Assenze: decide l'AI sulla copertura",
  version: 3,
  startedAt: '2026-12-12T10:03:12Z',
  finishedAt: '2026-12-12T10:03:15Z',
  durationMs: 3084,
  path: ['trigger', 'filtro', 'decide', 'approva', 'avvisa'],
  graph: mockupStudioGraph,
  can: { retry: true },
  nodes: [
    { id: 'trigger', type: 'richiesta.creata', category: 'trigger', label: 'Richiesta creata', status: 'succeeded', startedAt: '2026-12-12T10:03:12Z', durationMs: 0, summary: 'causale ROL · giorni 2 · origine app' },
    { id: 'filtro', type: 'condizioni', category: 'condition', label: '3 condizioni (E)', status: 'succeeded', startedAt: '2026-12-12T10:03:12Z', durationMs: 4, summary: 'tutte vere: Vendite · 2 ≤ 3 · dipendente' },
    {
      id: 'decide',
      type: 'ai.decide',
      category: 'ai',
      label: "Decide l'AI → Sì",
      status: 'succeeded',
      startedAt: '2026-12-12T10:03:12Z',
      durationMs: 1900,
      summary: 'Motivo: «Nel periodo restano 3 colleghi su 5 e non ci sono saldi né inventario.»',
      output: { decisione: 'si', confidenza: 'alta' },
    },
    { id: 'approva', type: 'richiesta.approva', category: 'action', label: 'Approva richiesta', status: 'succeeded', startedAt: '2026-12-12T10:03:14Z', durationMs: 180, operationId: 'op_7Hk2', summary: '«Approvata automaticamente»' },
    {
      id: 'avvisa',
      type: 'notifica',
      category: 'action',
      label: 'Notifica',
      status: 'failed',
      startedAt: '2026-12-12T10:03:14Z',
      durationMs: 1000,
      attempts: 3,
      error: 'Nessun destinatario raggiungibile: il responsabile non ha canali attivi.',
    },
    { id: 'conferma', type: 'chiedi_conferma', category: 'flow', label: 'Chiedi conferma', status: 'pending', startedAt: null, durationMs: null, summary: "ramo «No» dell'AI" },
    { id: 'proprietario', type: 'notifica', category: 'action', label: 'Notifica al proprietario', status: 'pending', startedAt: null, durationMs: null, summary: "ramo «Non deciso» dell'AI" },
  ],
};
