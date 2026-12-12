import type { GraphV2 } from '../types';

/** «Assenze: decide l'AI sulla copertura» — the 7-node graph of mockup 04. */
export const mockupStudioGraph: GraphV2 = {
  schema_version: 1,
  kind: 'laravel-flow',
  metadata: { name: "Assenze: decide l'AI sulla copertura" },
  nodes: [
    { id: 'trigger', type: 'richiesta.creata', config: { causali: 'Ferie, ROL, Permessi' }, position: { x: 0, y: 170 } },
    {
      id: 'filtro',
      type: 'condizioni',
      config: {
        riepilogo: 'Magazzino, Vendite · ≤ 3 giorni · non P.IVA',
        where: {
          op: 'and',
          items: [
            { field: 'reparto', operator: 'in', value: ['r-mag', 'r-ven'] },
            { field: 'giorni', operator: 'lte', value: 3 },
            { field: 'piva', operator: 'is_false', value: null },
          ],
        },
      },
      position: { x: 290, y: 170 },
    },
    {
      id: 'decide',
      type: 'ai.decide',
      config: {
        titolo: '«Il reparto resta coperto?»',
        domanda: 'Approva solo se la richiesta non lascia il reparto scoperto: nello stesso periodo ci devono essere almeno 2 colleghi presenti e non deve cadere in un periodo di saldi o inventario.',
        modello: 'Economico',
        timeout: 20,
      },
      position: { x: 580, y: 170 },
    },
    { id: 'approva', type: 'richiesta.approva', config: { nota: '«Approvata automaticamente»' }, position: { x: 870, y: 0 } },
    { id: 'avvisa', type: 'notifica', config: { destinatari: 'Responsabile + Segreteria', canali: ['campanella', 'push', 'email'] }, position: { x: 1160, y: 0 } },
    { id: 'conferma', type: 'chiedi_conferma', config: { a_chi: 'al responsabile del reparto', scadenza: 'scade in 48 h' }, position: { x: 870, y: 170 } },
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
