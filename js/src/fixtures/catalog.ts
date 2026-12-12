import type { ConditionField, NodeTypeSchema } from '../types';

/** Demo fields for the conditions node (ids only in values; labels are display). */
export const mockupConditionFields: ConditionField[] = [
  { key: 'progetto', label: 'Progetto', type: 'ref', refType: 'progetto', group: 'Richiesta', options: [{ value: 'p-alfa', label: 'Alfa' }, { value: 'p-beta', label: 'Beta' }, { value: 'p-gamma', label: 'Gamma' }] },
  { key: 'importo', label: 'Importo richiesto', type: 'number', unit: '€', group: 'Richiesta' },
  { key: 'motivo', label: 'Motivo', type: 'enum', group: 'Richiesta', options: [{ value: 'danneggiato', label: 'Prodotto danneggiato' }, { value: 'ritardo', label: 'Consegna in ritardo' }, { value: 'errato', label: 'Articolo errato' }] },
  { key: 'data_ordine', label: "Data dell'ordine", type: 'date', group: 'Richiesta' },
  { key: 'cliente', label: 'Cliente', type: 'ref', refType: 'cliente', group: 'Cliente' },
  { key: 'vip', label: 'Cliente VIP', type: 'boolean', group: 'Cliente' },
];

const one = [{ id: 'in', label: 'Ingresso' }];
const out = [{ id: 'out', label: 'Avanti' }];
const text = (title: string, maxLength = 200) => ({ type: 'string', title, maxLength });

/** The palette of mockup 04: Trigger 3, Conditions 2, AI 2, Actions 6, Flow 4. */
export const mockupCatalog: NodeTypeSchema[] = [
  { type: 'richiesta.creata', category: 'trigger', label: 'Richiesta creata', description: 'Quando un cliente apre una richiesta', icon: 'inbox', inputs: [], outputs: out, configSchema: { type: 'object', properties: { canali: text('Canali') } } },
  { type: 'ordine.in_ritardo', category: 'trigger', label: 'Ordine in ritardo', description: 'Quando una consegna supera la data prevista', icon: 'pin', inputs: [], outputs: out, configSchema: { type: 'object' } },
  { type: 'scadenza.in_arrivo', category: 'trigger', label: 'Scadenza in arrivo', description: 'Alcuni giorni prima di una scadenza', icon: 'clock', inputs: [], outputs: out, configSchema: { type: 'object', properties: { giorni: { type: 'integer', title: 'Giorni prima', default: 7 } } } },
  {
    type: 'condizioni',
    category: 'condition',
    label: 'Condizioni E/O',
    description: 'Prosegue solo se le condizioni sono vere',
    icon: 'filter',
    inputs: one,
    outputs: out,
    configSchema: { type: 'object', properties: { riepilogo: text('Riepilogo'), where: { type: 'object', title: 'Condizioni' } } },
    uiSchema: { where: { renderer: 'conditions', props: { fields: mockupConditionFields } } },
  },
  { type: 'se_altrimenti', category: 'condition', label: 'Se / altrimenti', description: 'Due strade', icon: 'branch', inputs: one, outputs: [{ id: 'si', label: 'Sì' }, { id: 'no', label: 'No' }], configSchema: { type: 'object' } },
  {
    type: 'ai.decide',
    category: 'ai',
    label: "Decide l'AI",
    description: 'Sì / No / Non deciso',
    icon: 'ai',
    inputs: one,
    outputs: [{ id: 'si', label: 'Sì' }, { id: 'no', label: 'No' }, { id: 'non_deciso', label: 'Non deciso' }],
    configSchema: {
      type: 'object',
      required: ['domanda'],
      properties: {
        titolo: text('Titolo breve', 60),
        domanda: { type: 'string', title: "Domanda per l'AI", maxLength: 1000 },
        modello: { type: 'string', title: 'Modello', enum: ['Economico', 'Bilanciato', 'Accurato'], default: 'Economico' },
        timeout: { type: 'integer', title: 'Tempo massimo (s)', minimum: 5, maximum: 60, default: 20 },
        chiave: { type: 'string', title: 'Chiave del fornitore', writeOnly: true },
      },
    },
  },
  { type: 'ai.scrivi', category: 'ai', label: "Scrivi con l'AI", description: 'Prepara un testo', icon: 'pen', inputs: one, outputs: out, configSchema: { type: 'object', properties: { istruzioni: { type: 'string', title: 'Istruzioni', maxLength: 1000 } } } },
  { type: 'richiesta.approva', category: 'action', label: 'Approva richiesta', description: 'Approva e annota', icon: 'check', inputs: one, outputs: out, configSchema: { type: 'object', properties: { nota: text('Nota') } } },
  { type: 'richiesta.rifiuta', category: 'action', label: 'Rifiuta richiesta', description: 'Rifiuta con un motivo', icon: 'x', inputs: one, outputs: out, configSchema: { type: 'object', required: ['motivo'], properties: { motivo: text('Motivo') } } },
  {
    type: 'notifica',
    category: 'action',
    label: 'Notifica',
    description: 'Avvisa i destinatari scelti',
    icon: 'bell',
    inputs: one,
    outputs: [],
    configSchema: {
      type: 'object',
      properties: {
        destinatari: text('Destinatari'),
        canali: { type: 'array', title: 'Canali', items: { type: 'string', enum: ['campanella', 'push', 'email'] }, default: ['campanella'] },
      },
    },
  },
  { type: 'operazione.massiva', category: 'action', label: 'Operazione massiva', description: 'Ripete su più elementi', icon: 'bulk', inputs: one, outputs: out, configSchema: { type: 'object' } },
  { type: 'ticket.crea', category: 'action', label: 'Crea ticket', description: "Apre un ticket all'assistenza", icon: 'cal', inputs: one, outputs: out, configSchema: { type: 'object' } },
  { type: 'rimborso.crea', category: 'action', label: 'Crea rimborso', description: 'Prepara un rimborso', icon: 'euro', inputs: one, outputs: out, configSchema: { type: 'object' }, disabledReason: 'Ti manca il permesso «Rimborsi»' },
  { type: 'attendi', category: 'flow', label: 'Attendi', description: 'Aspetta un tempo', icon: 'hour', inputs: one, outputs: out, configSchema: { type: 'object', properties: { ore: { type: 'integer', title: 'Ore', default: 24 } } } },
  { type: 'chiedi_conferma', category: 'flow', label: 'Chiedi conferma', description: 'Qualcuno decide', icon: 'hand', inputs: one, outputs: [{ id: 'si', label: 'Confermata' }, { id: 'no', label: 'Rifiutata' }], configSchema: { type: 'object', properties: { a_chi: text('A chi'), scadenza: text('Scade') } } },
  { type: 'per_ogni_elemento', category: 'flow', label: 'Per ogni elemento', description: 'Ripete i passi per ciascuno', icon: 'repeat', inputs: one, outputs: out, configSchema: { type: 'object' } },
  { type: 'fermati', category: 'flow', label: 'Fermati', description: 'Termina il flusso', icon: 'stop', inputs: one, outputs: [], configSchema: { type: 'object' } },
];
