import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { italianLabels } from '../fixtures/italianLabels';
import { LabelsProvider } from '../labels/LabelsContext';
import type { FieldRenderer, JSONSchema, NodeTypeSchema } from '../types';
import { SchemaForm } from './SchemaForm';

const customers = [
  { id: 'c-1', label: 'Rossi Srl' },
  { id: 'c-2', label: 'Bianchi Spa' },
  { id: 'c-3', label: 'Verdi & Figli' },
];
const projects = [
  { id: 'p-alfa', label: 'Progetto Alfa' },
  { id: 'p-beta', label: 'Progetto Beta' },
];

/** Fake host controls: chips that emit ids and show labels. */
const chips = (options: { id: string; label: string }[]): FieldRenderer =>
  function Chips({ value, onChange }) {
    const list = Array.isArray(value) ? (value as string[]) : [];
    return (
      <span className="fs-chips">
        {options.map((o) => (
          <button key={o.id} type="button" className="fs-chip" aria-pressed={list.includes(o.id)} onClick={() => onChange(list.includes(o.id) ? list.filter((v) => v !== o.id) : [...list, o.id])}>
            {o.label}
          </button>
        ))}
      </span>
    );
  };

const schema: JSONSchema = {
  type: 'object',
  required: ['chi'],
  properties: {
    chi: { type: 'array', title: 'Clienti da avvisare', items: { type: 'string' } },
    progetti: { type: 'array', title: 'Progetti', items: { type: 'string' } },
    messaggio: { type: 'string', title: 'Messaggio', maxLength: 500, description: 'Testo della notifica' },
    chiave: { type: 'string', title: 'Chiave del servizio', writeOnly: true },
  },
};
const uiSchema: NodeTypeSchema['uiSchema'] = { chi: { renderer: 'cliente' }, progetti: { renderer: 'progetto' }, messaggio: { renderer: 'textarea' } };

function HostRenderers() {
  const [value, setValue] = useState<Record<string, unknown>>({ chi: ['c-1'], chiave: 'stored-secret' });
  return (
    <LabelsProvider labels={italianLabels}>
      <div className="fs-root" style={{ maxWidth: 360, padding: 24 }}>
        <SchemaForm schema={schema} uiSchema={uiSchema} value={value} onChange={setValue} renderers={{ cliente: chips(customers), progetto: chips(projects) }} />
        <pre style={{ fontSize: 12 }}>{JSON.stringify(value, null, 2)}</pre>
      </div>
    </LabelsProvider>
  );
}

const meta: Meta<typeof HostRenderers> = { title: 'Inspector', component: HostRenderers };
export default meta;
export const HostRenderersStory: StoryObj<typeof HostRenderers> = { name: 'Host renderers' };
