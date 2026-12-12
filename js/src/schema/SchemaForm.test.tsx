import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { FieldRenderer, JSONSchema, NodeTypeSchema } from '../types';
import { SchemaForm } from './SchemaForm';

const obj = (properties: Record<string, JSONSchema>, required: string[] = []): JSONSchema => ({ type: 'object', properties, required });

type FormProps = {
  schema: JSONSchema;
  uiSchema?: NodeTypeSchema['uiSchema'];
  value?: Record<string, unknown>;
  renderers?: Record<string, FieldRenderer>;
  readOnly?: boolean;
  errors?: Record<string, string>;
  onChange?: (v: Record<string, unknown>) => void;
};

function renderForm({ value = {}, renderers = {}, onChange = vi.fn(), ...rest }: FormProps) {
  return render(<SchemaForm value={value} renderers={renderers} onChange={onChange} {...rest} />);
}

function Controlled(props: Omit<FormProps, 'value'> & { initial: Record<string, unknown> }) {
  const [v, setV] = useState(props.initial);
  return (
    <SchemaForm
      schema={props.schema}
      uiSchema={props.uiSchema}
      renderers={props.renderers ?? {}}
      value={v}
      onChange={(next) => {
        setV(next);
        props.onChange?.(next);
      }}
    />
  );
}

describe('SchemaForm', () => {
  it('uses the host renderer named in uiSchema with its props', () => {
    const persona = vi.fn<FieldRenderer>(() => <div>PERSONA</div>);
    renderForm({ schema: obj({ chi: { type: 'array' } }), uiSchema: { chi: { renderer: 'persona', props: { multiple: true } } }, renderers: { persona } });
    expect(screen.getByText('PERSONA')).toBeInTheDocument();
    expect(persona.mock.calls[0]![0].props).toEqual({ multiple: true });
  });

  it('a host renderer overrides the builtin with the same name', () => {
    const text = vi.fn<FieldRenderer>(() => <div>HOST TEXT</div>);
    renderForm({ schema: obj({ a: { type: 'string' } }), uiSchema: { a: { renderer: 'text' } }, renderers: { text } });
    expect(screen.getByText('HOST TEXT')).toBeInTheDocument();
  });

  it('an unknown renderer shows a warning and a JSON fallback', () => {
    renderForm({ schema: obj({ a: { type: 'string' } }), uiSchema: { a: { renderer: 'boh' } }, value: { a: 'x' } });
    expect(screen.getByText('Missing control “boh”')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /a/i })).toHaveValue('"x"');
  });

  it('infers controls from schema types', () => {
    renderForm({
      schema: obj({
        name: { type: 'string', title: 'Name' },
        count: { type: 'integer', title: 'Count' },
        on: { type: 'boolean', title: 'On' },
        mode: { type: 'string', enum: ['a', 'b'], title: 'Mode' },
        tags: { type: 'array', items: { type: 'string', enum: ['x', 'y'] }, title: 'Tags' },
        long: { type: 'string', maxLength: 1000, title: 'Long' },
      }),
    });
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveProperty('tagName', 'INPUT');
    expect(screen.getByRole('spinbutton', { name: 'Count' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'On' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Mode' })).toBeInTheDocument();
    expect(screen.getByRole('listbox', { name: 'Tags' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Long' })).toHaveProperty('tagName', 'TEXTAREA');
  });

  it('renders nested objects in a fieldset', () => {
    renderForm({ schema: obj({ auth: { type: 'object', title: 'Auth', properties: { user: { type: 'string', title: 'User' } } } }), value: { auth: { user: 'u' } } });
    const group = screen.getByRole('group', { name: 'Auth' });
    expect(within(group).getByRole('textbox', { name: 'User' })).toHaveValue('u');
  });

  it('emits the whole config object on change preserving other keys', async () => {
    const onChange = vi.fn();
    render(<Controlled schema={obj({ a: { type: 'string', title: 'A' }, b: { type: 'string', title: 'B' } })} initial={{ a: '', b: 'keep', extra: 1 }} onChange={onChange} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'A' }), 'hi');
    expect(onChange).toHaveBeenLastCalledWith({ a: 'hi', b: 'keep', extra: 1 });
  });

  it('number fields emit numbers', () => {
    const onChange = vi.fn();
    renderForm({ schema: obj({ n: { type: 'integer', title: 'N' } }), onChange });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'N' }), { target: { value: '42' } });
    expect(onChange).toHaveBeenLastCalledWith({ n: 42 });
  });

  it('readOnly disables all controls', () => {
    renderForm({ schema: obj({ a: { type: 'string', title: 'A' }, b: { type: 'boolean', title: 'B' } }), readOnly: true });
    expect(screen.getByRole('textbox', { name: 'A' })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'B' })).toBeDisabled();
  });

  it('shows required markers, descriptions and errors', () => {
    renderForm({ schema: obj({ a: { type: 'string', title: 'A', description: 'Help text' } }, ['a']), errors: { '/a': 'Required' } });
    expect(screen.getByText('Help text')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /A/ })).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Required')).toBeInTheDocument();
  });

  it('shows a character counter when maxLength is set', () => {
    document.documentElement.lang = 'it-IT';
    renderForm({ schema: obj({ p: { type: 'string', title: 'P', maxLength: 1000 } }), value: { p: 'x'.repeat(186) } });
    expect(screen.getByText('186 / 1.000 characters')).toBeInTheDocument();
    document.documentElement.lang = '';
  });

  it('a writeOnly field never echoes its value and only writes when typed', async () => {
    const onChange = vi.fn();
    render(<Controlled schema={obj({ token: { type: 'string', title: 'Token', writeOnly: true } })} initial={{ token: 'secret' }} onChange={onChange} />);
    const input = screen.getByLabelText('Token');
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('placeholder', '••••');
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.type(input, 'new');
    expect(onChange).toHaveBeenLastCalledWith({ token: 'new' });
  });

  it('emptying a typed secret drops the key instead of sending an empty string', async () => {
    const onChange = vi.fn();
    render(<Controlled schema={obj({ token: { type: 'string', title: 'Token', writeOnly: true } })} initial={{}} onChange={onChange} />);
    const input = screen.getByLabelText('Token');
    await userEvent.type(input, 'ab');
    await userEvent.clear(input);
    expect(onChange.mock.lastCall![0]).not.toHaveProperty('token');
  });

  it('host renderers learn about read-only through props.readOnly', () => {
    const seen = vi.fn();
    const Probe: FieldRenderer = ({ props }) => {
      seen(props?.readOnly);
      return <span>probe</span>;
    };
    renderForm({ schema: obj({ p: { type: 'string', title: 'P' } }), uiSchema: { p: { renderer: 'probe', props: { multiple: true } } }, renderers: { probe: Probe }, readOnly: true });
    expect(seen).toHaveBeenLastCalledWith(true);
  });

  it('the builtin conditions renderer edits a ConditionGroup with the fields from props', async () => {
    const onChange = vi.fn();
    renderForm({
      schema: obj({ where: { type: 'object', title: 'Where' } }),
      uiSchema: { where: { renderer: 'conditions', props: { fields: [{ key: 'giorni', label: 'Giorni', type: 'number' }] } } },
      value: { where: { op: 'and', items: [] } },
      onChange,
    });
    expect(screen.getByRole('group', { name: 'All of these (AND)' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add condition' }));
    await userEvent.click(screen.getByRole('option', { name: 'Giorni' }));
    expect(onChange).toHaveBeenLastCalledWith({ where: { op: 'and', items: [{ field: 'giorni', operator: 'eq', value: null }] } });
  });
});
