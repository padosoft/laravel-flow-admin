import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { mockupConditionFields } from '../fixtures/catalog';
import { italianLabels } from '../fixtures/italianLabels';
import type { ConditionGroup, ResolveRefOptions } from '../types';

const customers = [
  { value: 'c-1', label: 'Rossi Srl', description: 'Milano' },
  { value: 'c-2', label: 'Bianchi Spa', description: 'Torino' },
  { value: 'c-3', label: 'Verdi & Figli', description: 'Bologna' },
];

/** Fake host lookup: a real host would call its own search endpoint. */
const resolveRefOptions: ResolveRefOptions = (refType, query) =>
  refType === 'cliente' ? customers.filter((c) => c.label.toLowerCase().includes(query.toLowerCase())) : [];
import { ConditionBuilder } from './ConditionBuilder';

function Stateful({ initial }: { initial: ConditionGroup }) {
  const [value, setValue] = useState(initial);
  return (
    <div style={{ maxWidth: 760, padding: 24 }}>
      <ConditionBuilder fields={mockupConditionFields} value={value} onChange={setValue} labels={italianLabels} resolveRefOptions={resolveRefOptions} />
      <pre style={{ fontSize: 12 }}>{JSON.stringify(value, null, 2)}</pre>
    </div>
  );
}

const meta: Meta<typeof Stateful> = { title: 'Conditions', component: Stateful };
export default meta;
type Story = StoryObj<typeof Stateful>;

export const Nested: Story = {
  args: {
    initial: {
      op: 'and',
      items: [
        { field: 'progetto', operator: 'in', value: ['p-alfa', 'p-beta'] },
        { field: 'importo', operator: 'lte', value: 200 },
        { field: 'cliente', operator: 'in', value: ['c-1'] },
        { op: 'or', items: [{ field: 'motivo', operator: 'in', value: ['ritardo'] }, { field: 'vip', operator: 'is_false', value: null }] },
      ],
    },
  },
};

export const TooDeep: Story = {
  name: 'Too deep',
  args: {
    initial: { op: 'and', items: [{ op: 'or', items: [{ op: 'and', items: [{ op: 'or', items: [{ field: 'importo', operator: 'gt', value: 3 }] }] }] }] },
  },
};
