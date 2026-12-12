import { useState } from 'react';
import { ConditionBuilder } from '../src/conditions/ConditionBuilder';
import type { ConditionField, ConditionGroup, FieldRenderer } from '../src/types';

export const harnessFields: ConditionField[] = [
  { key: 'progetto', label: 'Project', type: 'ref', refType: 'project', renderer: 'chips', group: 'Request', props: { options: [{ value: 'p-1', label: 'Alpha' }, { value: 'p-2', label: 'Beta' }] } },
  { key: 'giorni', label: 'Days', type: 'number', unit: 'days', group: 'Request' },
  { key: 'tipo', label: 'Type', type: 'enum', options: [{ value: 'reso', label: 'Return' }, { value: 'cambio', label: 'Exchange' }], group: 'Request' },
  { key: 'vip', label: 'VIP customer', type: 'boolean', group: 'Customer' },
];

/** Stand-in for a host reference control: emits ids, shows labels. */
const chips: FieldRenderer = ({ value, onChange, props }) => {
  const options = (props?.options ?? []) as { value: string; label: string }[];
  const list = Array.isArray(value) ? (value as string[]) : [];

  return (
    <span className="fs-chips">
      {options.map((o) => (
        <button key={o.value} type="button" className="fs-chip" aria-pressed={list.includes(o.value)} onClick={() => onChange(list.includes(o.value) ? list.filter((v) => v !== o.value) : [...list, o.value])}>
          {o.label}
        </button>
      ))}
    </span>
  );
};

export function ConditionBuilderHarness({ initial, onEmit }: { initial: ConditionGroup; onEmit?: (g: ConditionGroup) => void }) {
  const [value, setValue] = useState(initial);

  return (
    <div style={{ width: 720, padding: 16 }}>
      <ConditionBuilder
        fields={harnessFields}
        value={value}
        renderers={{ chips }}
        onChange={(g) => {
          setValue(g);
          onEmit?.(g);
        }}
      />
    </div>
  );
}
