import { schema } from '../test/builders';
import type { NodeTypeSchema } from '../types';

export const testCatalog: NodeTypeSchema[] = [
  schema('notify', { category: 'action', label: 'Notify', description: 'Send a notification' }),
  schema('request.created', { category: 'trigger', label: 'Request created', description: 'When a request arrives', inputs: [] }),
  schema('ai.decide', {
    category: 'ai',
    label: 'AI decides',
    description: 'Yes / No / Undecided',
    outputs: [
      { id: 'si', label: 'Yes' },
      { id: 'no', label: 'No' },
      { id: 'non_deciso', label: 'Undecided' },
    ],
    configSchema: { type: 'object', required: ['prompt'], properties: { prompt: { type: 'string', title: 'Prompt', maxLength: 1000 } } },
  }),
  schema('conditions', { category: 'condition', label: 'AND/OR conditions', description: 'Filter' }),
  schema('wait', { category: 'flow', label: 'Wait', description: 'Pause the flow' }),
  schema('refund', { category: 'action', label: 'Create refund', description: 'Refund', disabledReason: 'Missing permission «Refunds»' }),
];
