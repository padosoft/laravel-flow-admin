import type { RunView } from '../types';
import { mockupStudioGraph } from './mockupStudio';

/** A failed run (fictitious data): the AI said yes, the final notification failed. */
export const mockupRun: RunView = {
  id: 'E-18397',
  status: 'failed',
  definitionName: "Rimborsi: decide l'AI",
  version: 3,
  startedAt: '2026-12-12T10:03:12Z',
  finishedAt: '2026-12-12T10:03:15Z',
  durationMs: 3084,
  path: ['trigger', 'filtro', 'decide', 'approva', 'avvisa'],
  graph: mockupStudioGraph,
  can: { retry: true },
  nodes: [
    { id: 'trigger', type: 'richiesta.creata', category: 'trigger', label: 'Richiesta creata', status: 'succeeded', startedAt: '2026-12-12T10:03:12Z', durationMs: 0, summary: 'motivo ritardo · 84 € · origine portale' },
    { id: 'filtro', type: 'condizioni', category: 'condition', label: '3 condizioni (E)', status: 'succeeded', startedAt: '2026-12-12T10:03:12Z', durationMs: 4, summary: 'tutte vere: Beta · 84 ≤ 200 · non VIP' },
    {
      id: 'decide',
      type: 'ai.decide',
      category: 'ai',
      label: "Decide l'AI → Sì",
      status: 'succeeded',
      startedAt: '2026-12-12T10:03:12Z',
      durationMs: 1900,
      summary: 'Motivo: «Consegna arrivata con 7 giorni di ritardo e nessun rimborso negli ultimi 90 giorni.»',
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
      error: 'Nessun destinatario raggiungibile: il canale email non risponde.',
    },
    { id: 'conferma', type: 'chiedi_conferma', category: 'flow', label: 'Chiedi conferma', status: 'pending', startedAt: null, durationMs: null, summary: "ramo «No» dell'AI" },
    { id: 'proprietario', type: 'notifica', category: 'action', label: 'Notifica al proprietario', status: 'pending', startedAt: null, durationMs: null, summary: "ramo «Non deciso» dell'AI" },
  ],
};
