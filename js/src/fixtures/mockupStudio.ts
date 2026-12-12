import type { GraphV2 } from '../types';

/** «Rimborsi: decide l'AI» — the 7-node graph used by stories, screenshots and component tests (fictitious data). */
export const mockupStudioGraph: GraphV2 = {
  schema_version: 1,
  kind: 'laravel-flow',
  metadata: { name: "Rimborsi: decide l'AI" },
  nodes: [
    { id: 'trigger', type: 'richiesta.creata', config: { canali: 'Email, Portale, Telefono' }, position: { x: 0, y: 170 } },
    {
      id: 'filtro',
      type: 'condizioni',
      config: {
        riepilogo: 'Alfa, Beta · ≤ 200 € · non VIP',
        where: {
          op: 'and',
          items: [
            { field: 'progetto', operator: 'in', value: ['p-alfa', 'p-beta'] },
            { field: 'importo', operator: 'lte', value: 200 },
            { field: 'vip', operator: 'is_false', value: null },
          ],
        },
      },
      position: { x: 290, y: 170 },
    },
    {
      id: 'decide',
      type: 'ai.decide',
      config: {
        titolo: '«Il rimborso è giustificato?»',
        domanda: "Approva solo se il motivo è coerente con lo storico dell'ordine: consegna in ritardo di oltre 5 giorni o prodotto segnalato come danneggiato, e nessun altro rimborso allo stesso cliente negli ultimi 90 giorni.",
        modello: 'Economico',
        timeout: 20,
      },
      position: { x: 580, y: 170 },
    },
    { id: 'approva', type: 'richiesta.approva', config: { nota: '«Approvata automaticamente»' }, position: { x: 870, y: 0 } },
    { id: 'avvisa', type: 'notifica', config: { destinatari: 'Assistenza clienti + Amministrazione', canali: ['campanella', 'push', 'email'] }, position: { x: 1160, y: 0 } },
    { id: 'conferma', type: 'chiedi_conferma', config: { a_chi: 'al responsabile del progetto', scadenza: 'scade in 48 h' }, position: { x: 870, y: 170 } },
    { id: 'proprietario', type: 'notifica', config: { destinatari: "al proprietario: «l'AI non ha deciso»", canali: ['campanella'] }, position: { x: 870, y: 340 } },
  ],
  connections: [
    { sourceNodeId: 'trigger', sourcePortKey: 'out', targetNodeId: 'filtro', targetPortKey: 'in' },
    { sourceNodeId: 'filtro', sourcePortKey: 'out', targetNodeId: 'decide', targetPortKey: 'in' },
    { sourceNodeId: 'decide', sourcePortKey: 'si', targetNodeId: 'approva', targetPortKey: 'in' },
    { sourceNodeId: 'approva', sourcePortKey: 'out', targetNodeId: 'avvisa', targetPortKey: 'in' },
    { sourceNodeId: 'decide', sourcePortKey: 'no', targetNodeId: 'conferma', targetPortKey: 'in' },
    { sourceNodeId: 'decide', sourcePortKey: 'non_deciso', targetNodeId: 'proprietario', targetPortKey: 'in' },
  ],
};
