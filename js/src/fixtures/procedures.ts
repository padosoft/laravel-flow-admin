import type { GraphV2, NodeTypeSchema, PaletteGroup, ParamField, ParamTypeOption } from '../types';

/** Demo catalog with "on request" procedures (stories and component tests; not in the bundle). */

const one = [{ id: 'in', label: 'Ingresso' }];
const out = [{ id: 'out', label: 'Poi' }];

/** The closed output subset of an AI analysis step: text, choice, yes/no, list, number. */
export const aiOutputTypes: ParamTypeOption[] = [
  { value: 'text', label: 'Testo', schema: { type: 'string' } },
  { value: 'choice', label: 'Scelta', schema: { type: 'string' }, hasOptions: true },
  { value: 'yesno', label: 'Sì / no', schema: { type: 'boolean' } },
  { value: 'list', label: 'Elenco', schema: { type: 'array', items: { type: 'string' } } },
  { value: 'number', label: 'Numero', schema: { type: 'number' } },
];

/** Parameter types of a procedure launched by hand: domain references are `integer` + the host's own picker. */
export const procedureParamTypes: ParamTypeOption[] = [
  { value: 'person', label: 'Persona', schema: { type: 'integer' }, defaultInput: 'none' },
  { value: 'site', label: 'Sede', schema: { type: 'integer' }, defaultInput: 'none' },
  { value: 'period', label: 'Periodo', schema: { type: 'string', format: 'period' } },
  { value: 'month', label: 'Mese', schema: { type: 'string', format: 'month' } },
  { value: 'number', label: 'Numero', schema: { type: 'number' } },
  { value: 'text', label: 'Testo', schema: { type: 'string', maxLength: 200 } },
  { value: 'yesno', label: 'Sì / no', schema: { type: 'boolean' } },
];

export const procedureParams: ParamField[] = [
  { key: 'sede', type: 'site', label: 'Sede', required: true },
  { key: 'mese', type: 'month', label: 'Mese', required: true, default: 'previous_month', note: 'Di serie il mese scorso' },
];

export const aiOutputFields: ParamField[] = [
  { key: 'causa', type: 'text', label: '', note: 'Causa probabile', required: true },
  { key: 'gravita', type: 'choice', label: '', note: 'Quanto è grave', options: ['Bassa', 'Media', 'Alta'].map((v) => ({ value: v, label: v })) },
  { key: 'serve_controllo', type: 'yesno', label: '', note: 'Da vedere a mano' },
  { key: 'persone_coinvolte', type: 'list', label: '', note: 'Solo sigle, mai nomi' },
];

export const procedureGroups: PaletteGroup[] = [
  { id: 'when', label: 'Quando', category: 'trigger' },
  { id: 'if', label: 'Se', category: 'condition' },
  { id: 'ai', label: 'AI', category: 'ai' },
  { id: 'actions', label: 'Azioni', category: 'action' },
  { id: 'response', label: 'Risposta', category: 'flow' },
];

export const proceduresCatalog: NodeTypeSchema[] = [
  { type: 'procedure.on_request', category: 'trigger', group: 'when', badge: 'new', label: 'Su richiesta', description: 'Qualcuno la lancia, con i suoi dati', icon: 'request', inputs: [], outputs: out, configSchema: { type: 'object', properties: { params: { type: 'array', title: 'Dati da chiedere', 'x-widget': 'param-schema' } } }, uiSchema: { params: { renderer: 'param-schema', props: { types: procedureParamTypes } } } },
  { type: 'procedure.on_schedule', category: 'trigger', group: 'when', badge: 'new', label: 'A orario', description: 'Parte da sola il giorno e all’ora scelti', icon: 'schedule', inputs: [], outputs: out, configSchema: { type: 'object' } },
  { type: 'request.created', category: 'trigger', group: 'when', label: 'Richiesta creata', description: 'Quando arriva una richiesta', icon: 'inbox', inputs: [], outputs: out, configSchema: { type: 'object' } },
  { type: 'flow.conditions', category: 'condition', group: 'if', label: 'Condizioni', description: 'Prosegue solo se vere', icon: 'filter', inputs: one, outputs: [{ id: 'true', label: 'Sì' }, { id: 'false', label: 'No' }], configSchema: { type: 'object' } },
  { type: 'ai.decide', category: 'ai', group: 'if', label: "Decide l'AI", description: 'Sì / No / Non deciso', icon: 'ai', inputs: one, outputs: [{ id: 'si', label: 'Sì' }, { id: 'no', label: 'No' }], configSchema: { type: 'object' } },
  {
    type: 'ai.analyze',
    category: 'ai',
    group: 'ai',
    badge: 'new',
    label: "Analizza con l'AI",
    description: 'Legge i dati e restituisce i campi chiesti',
    icon: 'analyze',
    inputs: one,
    outputs: [{ id: 'ok', label: 'Fatto' }, { id: 'failed', label: 'Non riuscito' }],
    configSchema: {
      type: 'object',
      required: ['prompt'],
      properties: {
        prompt: { type: 'string', title: 'Cosa deve fare', maxLength: 1000 },
        schema: { type: 'object', title: 'Dati che restituisce (schema)', 'x-widget': 'param-schema' },
      },
    },
    uiSchema: { schema: { renderer: 'param-schema', props: { variant: 'output', types: aiOutputTypes, maxFields: 12 } } },
  },
  { type: 'recipe.run', category: 'ai', group: 'ai', badge: 'new', label: 'Lancia una ricetta', description: 'Crea una tabella da una ricetta pronta', icon: 'table', inputs: one, outputs: out, configSchema: { type: 'object' } },
  { type: 'ai.write', category: 'ai', group: 'ai', label: "Scrivi con l'AI", description: 'Un testo dai dati', icon: 'ai', inputs: one, outputs: out, configSchema: { type: 'object' } },
  { type: 'export.start', category: 'action', group: 'actions', badge: 'new', label: 'Genera export', description: 'Prepara un file da scaricare', icon: 'export', inputs: one, outputs: out, configSchema: { type: 'object' } },
  { type: 'notify', category: 'action', group: 'actions', label: 'Notifica', description: 'Avvisa qualcuno', icon: 'bell', inputs: one, outputs: out, configSchema: { type: 'object' } },
  { type: 'procedure.respond', category: 'flow', group: 'response', badge: 'new', label: 'Rispondi', description: 'Testo, tabella e allegati', icon: 'response', inputs: one, outputs: [], configSchema: { type: 'object' } },
];

export const proceduresGraph: GraphV2 = {
  schema_version: 1,
  kind: 'laravel-flow',
  metadata: {},
  nodes: [
    { id: 'when', type: 'procedure.on_request', config: { params: procedureParams }, position: { x: 0, y: 80 } },
    { id: 'analyze', type: 'ai.analyze', config: { prompt: 'Per ogni anomalia indica la causa probabile e quanto è grave.' }, position: { x: 300, y: 80 } },
    { id: 'export', type: 'export.start', config: {}, position: { x: 600, y: 80 } },
    { id: 'respond', type: 'procedure.respond', config: {}, position: { x: 900, y: 80 } },
  ],
  connections: [
    { sourceNodeId: 'when', sourcePortKey: 'out', targetNodeId: 'analyze', targetPortKey: 'in' },
    { sourceNodeId: 'analyze', sourcePortKey: 'ok', targetNodeId: 'export', targetPortKey: 'in' },
    { sourceNodeId: 'export', sourcePortKey: 'out', targetNodeId: 'respond', targetPortKey: 'in' },
  ],
};
