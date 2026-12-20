import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SchemaForm } from '../schema/SchemaForm';
import type { JSONSchema, ParamField, ParamTypeOption } from '../types';
import { ParamSchemaEditor, type ParamSchemaEditorProps } from './ParamSchemaEditor';

function Controlled({ initial = [], onFields, ...rest }: Partial<ParamSchemaEditorProps> & { initial?: ParamField[]; onFields?: (f: ParamField[]) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <ParamSchemaEditor
      value={value}
      onChange={(f) => {
        setValue(f);
        onFields?.(f);
      }}
      {...rest}
    />
  );
}

const row = (i: number) => document.querySelector(`[data-fs-param-row="${i}"]`) as HTMLElement;
const last = (spy: ReturnType<typeof vi.fn>) => spy.mock.calls.at(-1)![0] as ParamField[];

const aiTypes: ParamTypeOption[] = [
  { value: 'text', label: 'Testo', schema: { type: 'string' } },
  { value: 'choice', label: 'Scelta', schema: { type: 'string' }, hasOptions: true },
  { value: 'yesno', label: 'Sì / no', schema: { type: 'boolean' } },
  { value: 'list', label: 'Elenco', schema: { type: 'array', items: { type: 'string' } } },
  { value: 'number', label: 'Numero', schema: { type: 'number' } },
];

describe('ParamSchemaEditor', () => {
  it('adds a field, focuses its label and generates the technical name from it', async () => {
    const onFields = vi.fn();
    render(<Controlled onFields={onFields} />);
    expect(screen.getByText('No fields yet')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Add field/ }));
    expect(within(row(0)).getByLabelText('Label')).toHaveFocus();
    await userEvent.keyboard('Giorno di inizio');
    expect(last(onFields)).toEqual([{ key: 'giorno_di_inizio', type: 'text', label: 'Giorno di inizio' }]);
    expect(within(row(0)).getByLabelText('Technical name')).toHaveValue('giorno_di_inizio');
    expect(screen.getByText('1 / 12 fields')).toBeInTheDocument();
  });

  it('stops following the label once the technical name is edited, and sanitizes it', async () => {
    const onFields = vi.fn();
    render(<Controlled onFields={onFields} initial={[{ key: 'mese', type: 'text', label: 'Mese' }]} />);
    const key = within(row(0)).getByLabelText('Technical name');
    await userEvent.clear(key);
    await userEvent.type(key, 'Periodo Scelto');
    expect(key).toHaveValue('periodo_scelto');
    await userEvent.type(within(row(0)).getByLabelText('Label'), ' corrente');
    expect(last(onFields)[0]).toMatchObject({ key: 'periodo_scelto', label: 'Mese corrente' });
  });

  it('shows translated validation errors bound to their inputs', async () => {
    render(<Controlled initial={[{ key: 'a', type: 'text', label: 'A' }, { key: 'a', type: 'text', label: '' }]} />);
    const key = within(row(1)).getByLabelText('Technical name');
    expect(key).toHaveAttribute('aria-invalid', 'true');
    expect(key).toHaveAccessibleDescription(/Another field already uses this name/);
    expect(within(row(1)).getByLabelText('Label')).toHaveAccessibleDescription('Enter a label');
  });

  it('reorders with the move buttons, keeps the focus on the moved field and announces it', async () => {
    const onFields = vi.fn();
    render(<Controlled onFields={onFields} initial={[{ key: 'a', type: 'text', label: 'A' }, { key: 'b', type: 'text', label: 'B' }, { key: 'c', type: 'text', label: 'C' }]} />);
    expect(screen.getByRole('button', { name: 'Move “A” up' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Move “C” up' }));
    expect(last(onFields).map((f) => f.key)).toEqual(['a', 'c', 'b']);
    expect(screen.getByRole('button', { name: 'Move “C” up' })).toHaveFocus();
    expect(screen.getByText('“C” moved to position 2')).toBeInTheDocument();
    // At the top the up button is disabled: the focus goes to its neighbour.
    await userEvent.click(screen.getByRole('button', { name: 'Move “C” up' }));
    expect(screen.getByRole('button', { name: 'Move “C” down' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Remove “A”' }));
    expect(last(onFields).map((f) => f.key)).toEqual(['c', 'b']);
  });

  it('respects maxFields', async () => {
    render(<Controlled maxFields={2} initial={[{ key: 'a', type: 'text', label: 'A' }]} />);
    const add = screen.getByRole('button', { name: /Add field/ });
    await userEvent.click(add);
    expect(add).toBeDisabled();
    expect(screen.getByText('At most 2 fields')).toBeInTheDocument();
  });

  it('a choice type edits its options; changing type drops a default that no longer fits', async () => {
    const onFields = vi.fn();
    render(<Controlled onFields={onFields} initial={[{ key: 'n', type: 'number', label: 'N', default: 3 }]} />);
    await userEvent.selectOptions(within(row(0)).getByLabelText('Type'), 'choice');
    expect(last(onFields)[0]).toEqual({ key: 'n', type: 'choice', label: 'N', options: [] });
    expect(within(row(0)).getByText('Add at least one option')).toBeInTheDocument();
    const input = within(row(0)).getByLabelText('New option');
    await userEvent.type(input, 'Bassa{Enter}');
    await userEvent.type(input, 'Alta{Enter}');
    expect(last(onFields)[0]!.options).toEqual([{ value: 'Bassa', label: 'Bassa' }, { value: 'Alta', label: 'Alta' }]);
    await userEvent.selectOptions(within(row(0)).getByLabelText('Default value'), 'Alta');
    expect(last(onFields)[0]!.default).toBe('Alta');
    await userEvent.click(within(row(0)).getByRole('button', { name: 'Remove option “Bassa”' }));
    expect(last(onFields)[0]!.options).toEqual([{ value: 'Alta', label: 'Alta' }]);
  });

  it('output variant: name typed directly, description, no label nor default; host types and labels', async () => {
    const onFields = vi.fn();
    render(<Controlled variant="output" types={aiTypes} onFields={onFields} labels={{ 'paramSchema.add': 'Aggiungi un dato', 'paramSchema.name': 'Nome' }} />);
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi un dato/ }));
    expect(within(row(0)).getByLabelText('Nome')).toHaveFocus();
    await userEvent.keyboard('serve controllo');
    await userEvent.selectOptions(within(row(0)).getByLabelText('Type'), 'Sì / no');
    await userEvent.type(within(row(0)).getByLabelText('Description'), 'Da vedere a mano');
    expect(within(row(0)).queryByLabelText('Label')).toBeNull();
    expect(within(row(0)).queryByLabelText('Default value')).toBeNull();
    expect(last(onFields)).toEqual([{ key: 'serve_controllo', type: 'yesno', label: '', note: 'Da vedere a mano' }]);
  });

  it('readOnly disables every control and hides the edit buttons', () => {
    render(<Controlled readOnly initial={[{ key: 'a', type: 'choice', label: 'A', options: [{ value: 'x', label: 'x' }] }]} />);
    expect(within(row(0)).getByLabelText('Label')).toBeDisabled();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('is a labelled group', () => {
    render(<Controlled aria-label="Parametri" />);
    expect(screen.getByRole('group', { name: 'Parametri' })).toBeInTheDocument();
  });
});

describe('param-schema inspector widget', () => {
  const nodeSchema: JSONSchema = {
    type: 'object',
    properties: {
      prompt: { type: 'string', title: 'Prompt' },
      schema: { type: 'object', title: 'Data it returns', 'x-widget': 'param-schema' },
    },
  };

  function Form({ onConfig, initial = {}, props }: { onConfig: (c: Record<string, unknown>) => void; initial?: Record<string, unknown>; props?: Record<string, unknown> }) {
    const [value, setValue] = useState(initial);
    return (
      <SchemaForm
        schema={nodeSchema}
        uiSchema={props ? { schema: { renderer: 'param-schema', props } } : undefined}
        renderers={{}}
        value={value}
        onChange={(v) => {
          setValue(v);
          onConfig(v);
        }}
      />
    );
  }

  it('x-widget renders the editor and stores a JSON Schema object (closed subset with variant output)', async () => {
    const onConfig = vi.fn();
    render(<Form onConfig={onConfig} props={{ variant: 'output', types: aiTypes, maxFields: 12 }} />);
    const group = screen.getByRole('group', { name: 'Data it returns' });
    await userEvent.click(within(group).getByRole('button', { name: /Add field/ }));
    // A row without a name is kept on screen but not stored yet.
    expect(onConfig.mock.calls.at(-1)![0]).toEqual({});
    await userEvent.keyboard('causa');
    await userEvent.type(within(row(0)).getByLabelText('Description'), 'Causa probabile');
    expect(onConfig.mock.calls.at(-1)![0]).toEqual({ schema: { type: 'object', properties: { causa: { type: 'string', description: 'Causa probabile' } } } });
    expect(within(row(0)).getByLabelText('Name')).toHaveValue('causa');
  });

  it('loads an existing schema and reloads it when the value changes from outside', async () => {
    const onConfig = vi.fn();
    const existing = { type: 'object', properties: { gravita: { type: 'string', enum: ['Bassa', 'Alta'] } }, required: ['gravita'] };
    render(<Form onConfig={onConfig} initial={{ schema: existing }} props={{ variant: 'output', types: aiTypes }} />);
    expect(within(row(0)).getByLabelText('Name')).toHaveValue('gravita');
    expect(within(row(0)).getByLabelText('Type')).toHaveValue('choice');
    expect(within(row(0)).getByLabelText('Required')).toBeChecked();
    await userEvent.click(within(row(0)).getByRole('button', { name: /Remove “gravita”/ }));
    // No field left: the optional value is dropped instead of storing an empty schema.
    expect(onConfig.mock.calls.at(-1)![0]).toEqual({});
  });

  it('a list-typed field keeps the ParamField[] form', async () => {
    const onConfig = vi.fn();
    const listSchema: JSONSchema = { type: 'object', properties: { params: { type: 'array', title: 'Parameters', 'x-widget': 'param-schema' } } };
    function ListForm() {
      const [value, setValue] = useState<Record<string, unknown>>({});
      return (
        <SchemaForm
          schema={listSchema}
          renderers={{}}
          value={value}
          onChange={(v) => {
            setValue(v);
            onConfig(v);
          }}
        />
      );
    }
    render(<ListForm />);
    await userEvent.click(screen.getByRole('button', { name: /Add field/ }));
    await userEvent.keyboard('Mese');
    expect(onConfig.mock.calls.at(-1)![0]).toEqual({ params: [{ key: 'mese', type: 'text', label: 'Mese' }] });
  });
});
