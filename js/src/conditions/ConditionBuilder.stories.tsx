import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { mockupConditionFields } from '../fixtures/catalog';
import { italianLabels } from '../fixtures/italianLabels';
import type { ConditionGroup } from '../types';
import { ConditionBuilder } from './ConditionBuilder';

function Stateful({ initial }: { initial: ConditionGroup }) {
  const [value, setValue] = useState(initial);
  return (
    <div style={{ maxWidth: 760, padding: 24 }}>
      <ConditionBuilder fields={mockupConditionFields} value={value} onChange={setValue} labels={italianLabels} />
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
        { field: 'reparto', operator: 'in', value: ['r-mag', 'r-ven'] },
        { field: 'giorni', operator: 'lte', value: 3 },
        { op: 'or', items: [{ field: 'causale', operator: 'in', value: ['ferie'] }, { field: 'piva', operator: 'is_false', value: null }] },
      ],
    },
  },
};

export const TooDeep: Story = {
  name: 'Too deep',
  args: {
    initial: { op: 'and', items: [{ op: 'or', items: [{ op: 'and', items: [{ op: 'or', items: [{ field: 'giorni', operator: 'gt', value: 3 }] }] }] }] },
  },
};
