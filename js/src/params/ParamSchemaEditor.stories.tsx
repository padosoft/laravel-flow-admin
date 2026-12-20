import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { italianLabels } from '../fixtures/italianLabels';
import { aiOutputFields, aiOutputTypes, procedureParams, procedureParamTypes } from '../fixtures/procedures';
import type { ParamField } from '../types';
import { ParamSchemaEditor, type ParamSchemaEditorProps } from './ParamSchemaEditor';
import { toJsonSchema } from './paramSchema';

/** The editor plus the JSON Schema it produces, as a host would store it. */
function Stateful({ initial, annotations = true, ...rest }: Omit<ParamSchemaEditorProps, 'value' | 'onChange'> & { initial: ParamField[]; annotations?: boolean }) {
  const [value, setValue] = useState(initial);
  return (
    <div className="fs-root" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 460px) minmax(0, 1fr)', gap: 24, padding: 16 }}>
      <ParamSchemaEditor {...rest} value={value} onChange={setValue} />
      <pre className="fs-mono" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
        {JSON.stringify(toJsonSchema(value, { types: rest.types, annotations }), null, 2)}
      </pre>
    </div>
  );
}

const meta: Meta<typeof Stateful> = {
  title: 'Params/ParamSchemaEditor',
  component: Stateful,
  args: { labels: italianLabels },
};

export default meta;
type Story = StoryObj<typeof Stateful>;

/** Parameters asked when a procedure is launched by hand (host types, label → technical name). */
export const ProcedureParameters: Story = {
  name: 'Procedure parameters',
  args: { initial: procedureParams, types: procedureParamTypes, 'aria-label': 'Dati da chiedere' },
};

/** The data an AI analysis step returns: closed JSON Schema subset, max 12 fields. */
export const AiOutputSchema: Story = {
  name: 'AI output schema',
  args: { initial: aiOutputFields, types: aiOutputTypes, variant: 'output', annotations: false, 'aria-label': 'Dati che restituisce (schema)' },
};

export const DefaultTypesEnglish: Story = {
  name: 'Default types (English)',
  args: { initial: [], labels: undefined },
};

export const ReadOnly: Story = { name: 'Read only', args: { initial: procedureParams, types: procedureParamTypes, readOnly: true } };

export const Full: Story = {
  name: 'At the maximum (3)',
  args: { initial: procedureParams.concat({ key: 'nota', type: 'text', label: 'Nota' }), types: procedureParamTypes, maxFields: 3 },
};
