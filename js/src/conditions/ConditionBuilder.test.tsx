import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ConditionField, ConditionGroup, FieldRenderer } from '../types';
import { ConditionBuilder } from './ConditionBuilder';

const fields: ConditionField[] = [
  { key: 'causale', label: 'Causale', type: 'causale', renderer: 'causale', group: 'Richiesta', props: { multiple: true } },
  { key: 'giorni', label: 'Giorni', type: 'number', unit: 'gg', group: 'Richiesta' },
  { key: 'piva', label: 'Partita IVA', type: 'bool', group: 'Persona' },
  { key: 'tipo', label: 'Tipo', type: 'enum', options: [{ value: 'ferie', label: 'Ferie' }, { value: 'rol', label: 'ROL' }], group: 'Richiesta' },
];

const causaleRenderer: FieldRenderer = ({ onChange, props }) => (
  <button type="button" onClick={() => onChange(['c-12'])} data-multiple={String(props?.multiple)}>
    Scegli causale
  </button>
);

function Controlled({ initial, onChange, readOnly }: { initial: ConditionGroup; onChange: (g: ConditionGroup) => void; readOnly?: boolean }) {
  const [v, setV] = useState(initial);
  return (
    <ConditionBuilder
      fields={fields}
      value={v}
      readOnly={readOnly}
      renderers={{ causale: causaleRenderer }}
      onChange={(g) => {
        setV(g);
        onChange(g);
      }}
    />
  );
}

const empty = (): ConditionGroup => ({ op: 'and', items: [] });

describe('ConditionBuilder', () => {
  it('adds a leaf through the field picker and emits ids, never labels', async () => {
    const onChange = vi.fn();
    render(<Controlled initial={empty()} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add condition' }));
    await userEvent.click(screen.getByRole('option', { name: 'Causale' }));
    expect(onChange).toHaveBeenLastCalledWith({ op: 'and', items: [{ field: 'causale', operator: 'in', value: [] }] });
    const host = screen.getByRole('button', { name: 'Scegli causale' });
    expect(host).toHaveAttribute('data-multiple', 'true');
    await userEvent.click(host);
    expect(onChange).toHaveBeenLastCalledWith({ op: 'and', items: [{ field: 'causale', operator: 'in', value: ['c-12'] }] });
  });

  it('the field picker filters by search and groups fields', async () => {
    render(<Controlled initial={empty()} onChange={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add condition' }));
    expect(screen.getByRole('group', { name: 'Persona' })).toBeInTheDocument();
    await userEvent.type(screen.getByRole('combobox', { name: 'Search fields' }), 'gio');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Giorni']);
  });

  it('toggles a group between AND and OR', async () => {
    const onChange = vi.fn();
    render(<Controlled initial={empty()} onChange={onChange} />);
    expect(screen.getByRole('group', { name: 'All of these (AND)' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'OR' }));
    expect(onChange).toHaveBeenLastCalledWith({ op: 'or', items: [] });
    expect(screen.getByRole('group', { name: 'Any of these (OR)' })).toBeInTheDocument();
  });

  it('disables add group at depth 3', () => {
    render(<Controlled initial={{ op: 'and', items: [{ op: 'or', items: [{ op: 'and', items: [] }] }] }} onChange={vi.fn()} />);
    const byDepth = (d: number) => screen.getAllByRole('button', { name: 'Add group' }).find((b) => b.closest('[data-depth]')?.getAttribute('data-depth') === String(d))!;
    expect(byDepth(1)).toBeEnabled();
    expect(byDepth(2)).toBeEnabled();
    expect(byDepth(3)).toBeDisabled();
    expect(byDepth(3)).toHaveAttribute('title', 'Groups can be nested at most 3 levels deep');
  });

  it('shows a too-deep value read-only without calling onChange', () => {
    const onChange = vi.fn();
    const deep: ConditionGroup = { op: 'and', items: [{ op: 'or', items: [{ op: 'and', items: [{ op: 'or', items: [{ field: 'giorni', operator: 'gt', value: 3 }] }] }] }] };
    render(<ConditionBuilder fields={fields} value={deep} onChange={onChange} />);
    expect(screen.getByText(/nested deeper than the editor supports/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add condition' })).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('renders number with unit and between as two inputs', async () => {
    const onChange = vi.fn();
    render(<Controlled initial={{ op: 'and', items: [{ field: 'giorni', operator: 'eq', value: 3 }] }} onChange={onChange} />);
    expect(screen.getByText('gg')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Operator' }), 'between');
    expect(onChange).toHaveBeenLastCalledWith({ op: 'and', items: [{ field: 'giorni', operator: 'between', value: [null, null] }] });
    expect(screen.getAllByRole('spinbutton')).toHaveLength(2);
    expect(screen.getByText('and')).toBeInTheDocument();
    await userEvent.type(screen.getAllByRole('spinbutton')[1]!, '5');
    expect(onChange).toHaveBeenLastCalledWith({ op: 'and', items: [{ field: 'giorni', operator: 'between', value: [null, 5] }] });
  });

  it('boolean field has no value control', () => {
    render(<Controlled initial={{ op: 'and', items: [{ field: 'piva', operator: 'is_false', value: null }] }} onChange={vi.fn()} />);
    const row = screen.getByTestId('fs-cond-leaf');
    expect(within(row).queryByRole('textbox')).not.toBeInTheDocument();
    expect(within(row).queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(within(row).getByRole('combobox', { name: 'Operator' })).toHaveValue('is_false');
  });

  it('enum with "in" shows toggle chips that emit values', async () => {
    const onChange = vi.fn();
    render(<Controlled initial={{ op: 'and', items: [{ field: 'tipo', operator: 'in', value: [] }] }} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'ROL' }));
    expect(onChange).toHaveBeenLastCalledWith({ op: 'and', items: [{ field: 'tipo', operator: 'in', value: ['rol'] }] });
    expect(screen.getByRole('button', { name: 'ROL' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('removes a condition', async () => {
    const onChange = vi.fn();
    render(<Controlled initial={{ op: 'and', items: [{ field: 'piva', operator: 'is_true', value: null }] }} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onChange).toHaveBeenLastCalledWith({ op: 'and', items: [] });
  });

  it('readOnly disables every control', () => {
    render(<Controlled readOnly initial={{ op: 'and', items: [{ field: 'giorni', operator: 'eq', value: 3 }] }} onChange={vi.fn()} />);
    expect(screen.getByRole('combobox', { name: 'Operator' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Add condition' })).not.toBeInTheDocument();
  });

  it('host labels translate the builder', () => {
    render(<ConditionBuilder fields={fields} value={empty()} onChange={vi.fn()} labels={{ 'conditions.addCondition': 'Aggiungi condizione' }} />);
    expect(screen.getByRole('button', { name: 'Aggiungi condizione' })).toBeInTheDocument();
  });
});
