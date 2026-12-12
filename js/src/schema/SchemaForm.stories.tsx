import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { italianLabels } from '../fixtures/italianLabels';
import { LabelsProvider } from '../labels/LabelsContext';
import type { FieldRenderer, JSONSchema, NodeTypeSchema } from '../types';
import { SchemaForm } from './SchemaForm';

const people = [
  { id: 'p-1', label: 'Sara Conti' },
  { id: 'p-2', label: 'Marco Bianchi' },
  { id: 'p-3', label: 'Giulia Neri' },
];
const reasons = [
  { id: 'c-ferie', label: 'Ferie' },
  { id: 'c-rol', label: 'ROL' },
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
    chi: { type: 'array', title: 'Chi avvisare', items: { type: 'string' } },
    causali: { type: 'array', title: 'Causali', items: { type: 'string' } },
    messaggio: { type: 'string', title: 'Messaggio', maxLength: 500, description: 'Testo della notifica' },
    chiave: { type: 'string', title: 'Chiave del servizio', writeOnly: true },
  },
};
const uiSchema: NodeTypeSchema['uiSchema'] = { chi: { renderer: 'persona' }, causali: { renderer: 'causale' }, messaggio: { renderer: 'textarea' } };

function HostRenderers() {
  const [value, setValue] = useState<Record<string, unknown>>({ chi: ['p-1'], chiave: 'stored-secret' });
  return (
    <LabelsProvider labels={italianLabels}>
      <div className="fs-root" style={{ maxWidth: 360, padding: 24 }}>
        <SchemaForm schema={schema} uiSchema={uiSchema} value={value} onChange={setValue} renderers={{ persona: chips(people), causale: chips(reasons) }} />
        <pre style={{ fontSize: 12 }}>{JSON.stringify(value, null, 2)}</pre>
      </div>
    </LabelsProvider>
  );
}

const meta: Meta<typeof HostRenderers> = { title: 'Inspector', component: HostRenderers };
export default meta;
export const HostRenderersStory: StoryObj<typeof HostRenderers> = { name: 'Host renderers' };
