import { useState, type ChangeEvent } from 'react';
import { ConditionsField } from '../conditions/ConditionsField';
import { useLabels } from '../labels/LabelsContext';
import { ParamSchemaField } from '../params/ParamSchemaField';
import type { FieldRenderer, JSONSchema } from '../types';
import { useField } from './fieldContext';

type Option = { value: string | number; label: string };

function optionsOf(schema: JSONSchema, props?: Record<string, unknown>): Option[] {
  if (Array.isArray(props?.options)) return props.options as Option[];
  const source = schema.enum ?? schema.items?.enum ?? [];

  return source.map((v) => ({ value: v, label: String(v) }));
}

function aria(field: ReturnType<typeof useField>) {
  return { id: field?.id, 'aria-describedby': field?.describedBy, 'aria-invalid': field?.invalid ? true : undefined };
}

const Text: FieldRenderer = ({ value, onChange, schema }) => {
  const field = useField();
  if (schema.writeOnly) return <Secret value={value} onChange={onChange} schema={schema} />;

  return <input className="fs-input" type="text" {...aria(field)} value={typeof value === 'string' ? value : ''} maxLength={schema.maxLength} onChange={(e) => onChange(e.target.value)} />;
};

const Textarea: FieldRenderer = ({ value, onChange, schema }) => {
  const field = useField();

  return <textarea className="fs-input fs-textarea" {...aria(field)} rows={5} value={typeof value === 'string' ? value : ''} maxLength={schema.maxLength} onChange={(e) => onChange(e.target.value)} />;
};

function Secret({ onChange }: Parameters<FieldRenderer>[0]) {
  const field = useField();
  const t = useLabels();
  // Local state only: the stored secret never reaches the DOM.
  const [typed, setTyped] = useState('');

  return (
    <input
      className="fs-input"
      type="password"
      autoComplete="new-password"
      {...aria(field)}
      placeholder={t('field.secretPlaceholder')}
      title={t('field.secretHelp')}
      value={typed}
      onChange={(e) => {
        setTyped(e.target.value);
        // Emptied again: drop the key, so the server keeps the stored secret.
        onChange(e.target.value === '' ? undefined : e.target.value);
      }}
    />
  );
}

const NumberInput: FieldRenderer = ({ value, onChange, schema }) => {
  const field = useField();
  const integer = schema.type === 'integer';

  return (
    <input
      className="fs-input"
      type="number"
      {...aria(field)}
      min={schema.minimum}
      max={schema.maximum}
      step={integer ? 1 : 'any'}
      value={typeof value === 'number' ? value : ''}
      onChange={(e) => onChange(e.target.value === '' ? null : integer ? Number.parseInt(e.target.value, 10) : Number(e.target.value))}
    />
  );
};

const BooleanInput: FieldRenderer = ({ value, onChange }) => {
  const field = useField();

  return <input className="fs-checkbox" type="checkbox" {...aria(field)} checked={value === true} onChange={(e) => onChange(e.target.checked)} />;
};

const Select: FieldRenderer = ({ value, onChange, schema, props }) => {
  const field = useField();
  const t = useLabels();
  const options = optionsOf(schema, props);

  return (
    <select
      className="fs-input fs-select"
      {...aria(field)}
      value={value === undefined || value === null ? '' : String(value)}
      onChange={(e) => {
        const picked = options.find((o) => String(o.value) === e.target.value);
        onChange(picked ? picked.value : null);
      }}
    >
      <option value="">{t('field.choose')}</option>
      {options.map((o) => (
        <option key={String(o.value)} value={String(o.value)}>
          {o.label}
        </option>
      ))}
    </select>
  );
};

const MultiSelect: FieldRenderer = ({ value, onChange, schema, props }) => {
  const field = useField();
  const options = optionsOf(schema, props);
  const selected = Array.isArray(value) ? value.map(String) : [];

  return (
    <select
      className="fs-input fs-multiselect"
      multiple
      {...aria(field)}
      value={selected}
      onChange={(e: ChangeEvent<HTMLSelectElement>) => {
        const keys = Array.from(e.target.selectedOptions, (o) => o.value);
        onChange(options.filter((o) => keys.includes(String(o.value))).map((o) => o.value));
      }}
    >
      {options.map((o) => (
        <option key={String(o.value)} value={String(o.value)}>
          {o.label}
        </option>
      ))}
    </select>
  );
};

const Json: FieldRenderer = ({ value, onChange }) => {
  const field = useField();
  const t = useLabels();
  const [text, setText] = useState(() => (value === undefined ? '' : JSON.stringify(value, null, 2)));
  const [bad, setBad] = useState(false);

  return (
    <textarea
      className="fs-input fs-textarea fs-mono"
      {...aria(field)}
      aria-invalid={bad || field?.invalid ? true : undefined}
      title={t('field.json')}
      rows={4}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        try {
          onChange(e.target.value.trim() === '' ? undefined : JSON.parse(e.target.value));
          setBad(false);
        } catch {
          setBad(true);
        }
      }}
    />
  );
};

/** Builtin field controls, overridable by host renderers with the same name. */
export const builtinRenderers: Record<'text' | 'textarea' | 'number' | 'boolean' | 'select' | 'multiselect' | 'json' | 'conditions' | 'param-schema', FieldRenderer> = {
  text: Text,
  textarea: Textarea,
  number: NumberInput,
  boolean: BooleanInput,
  select: Select,
  multiselect: MultiSelect,
  json: Json,
  conditions: ConditionsField,
  'param-schema': ParamSchemaField,
};
