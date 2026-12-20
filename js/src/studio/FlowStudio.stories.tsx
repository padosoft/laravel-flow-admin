import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { mockupCatalog } from '../fixtures/catalog';
import { italianLabels } from '../fixtures/italianLabels';
import { largeGraph } from '../fixtures/large';
import { mockupStudioGraph } from '../fixtures/mockupStudio';
import { procedureGroups, proceduresCatalog, proceduresGraph } from '../fixtures/procedures';
import type { GraphV2 } from '../types';
import { FlowStudio, type FlowStudioProps } from './FlowStudio';

function Stateful(props: Omit<FlowStudioProps, 'onChange' | 'value'> & { initial: GraphV2 }) {
  const { initial, ...rest } = props;
  const [value, setValue] = useState(initial);
  return <FlowStudio {...rest} value={value} onChange={setValue} />;
}

const meta: Meta<typeof Stateful> = {
  title: 'Studio',
  component: Stateful,
  args: { catalog: mockupCatalog, initial: mockupStudioGraph, labels: italianLabels },
};

export default meta;
type Story = StoryObj<typeof Stateful>;

export const Editor: Story = { name: 'Editor' };

export const ReadOnlyTB: Story = { name: 'ReadOnly TB', args: { readOnly: true, orientation: 'TB' } };

export const DarkTheme: Story = { name: 'Dark theme', parameters: { fsTheme: 'dark' } };

export const UnknownNode: Story = {
  name: 'Unknown node',
  args: {
    initial: {
      ...mockupStudioGraph,
      nodes: [...mockupStudioGraph.nodes, { id: 'legacy', type: 'vecchio.nodo_rimosso', config: { x: 1 }, position: { x: 1160, y: 340 } }],
      connections: [...mockupStudioGraph.connections, { sourceNodeId: 'proprietario', sourcePortKey: 'out', targetNodeId: 'legacy', targetPortKey: 'in' }],
    },
  },
};

export const Large200: Story = { name: 'Large 200', args: { initial: largeGraph(200) } };

/** 3.2 — Palette sections (When / If / AI / Actions / Response), "New" badges, terminal "Respond" block, field schema editor in the inspector. */
export const ProceduresPalette: Story = {
  name: 'Procedures palette (3.2)',
  args: { catalog: proceduresCatalog, initial: proceduresGraph, paletteGroups: procedureGroups },
};
