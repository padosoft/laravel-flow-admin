import { useState, type JSX } from 'react';
import { useField } from '../schema/fieldContext';
import type { FieldRenderer, JSONSchema, ParamField, ParamTypeOption } from '../types';
import { ParamSchemaEditor } from './ParamSchemaEditor';
import { fromJsonSchema, toJsonSchema } from './paramSchema';

type Props = Parameters<FieldRenderer>[0];

const typeOf = (s: JSONSchema): string | undefined => (Array.isArray(s.type) ? s.type.find((t) => t !== 'null') : s.type);

const same = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * Inspector control (`param-schema`) for a config field that holds a field list: the field schema
 * carries `x-widget: 'param-schema'`, or the uiSchema names the renderer `param-schema`.
 *
 * Props (uiSchema `props`): `types`, `maxFields`, `variant` (`parameters` | `output`),
 * `format` (`json-schema`: the value is a JSON Schema object, the default unless the field is
 * an array or already holds a list; `fields`: the value is the `ParamField[]` list) and
 * `annotations` (for `json-schema`; default `true`, `false` with `variant: 'output'`).
 */
export function ParamSchemaField({ value, onChange, schema, props }: Props): JSX.Element {
  const field = useField();
  const types = Array.isArray(props?.types) ? (props.types as ParamTypeOption[]) : undefined;
  const maxFields = typeof props?.maxFields === 'number' ? props.maxFields : undefined;
  const variant = props?.variant === 'output' ? 'output' : 'parameters';
  const readOnly = props?.readOnly === true;
  const format = props?.format === 'fields' || props?.format === 'json-schema' ? props.format : Array.isArray(value) || typeOf(schema) === 'array' ? 'fields' : 'json-schema';
  const annotations = typeof props?.annotations === 'boolean' ? props.annotations : variant !== 'output';
  const common = {
    ...(types ? { types } : {}),
    ...(maxFields !== undefined ? { maxFields } : {}),
    ...(field?.id ? { id: field.id } : {}),
    ...(field?.describedBy ? { 'aria-describedby': field.describedBy } : {}),
    ...(typeof schema.title === 'string' ? { 'aria-label': schema.title } : {}),
    variant,
    readOnly,
  } as const;

  if (format === 'fields') {
    return <ParamSchemaEditor {...common} value={Array.isArray(value) ? (value as ParamField[]) : []} onChange={(next) => onChange(next)} />;
  }

  return <JsonSchemaValue {...common} value={value} onChange={onChange} annotations={annotations} />;
}

/**
 * The JSON Schema form keeps its own list while mounted: rows that cannot be in the schema yet
 * (no name, a duplicate) stay on screen until fixed. An outside change of the value reloads it.
 */
function JsonSchemaValue({ value, onChange, annotations, types, ...rest }: Omit<Parameters<typeof ParamSchemaEditor>[0], 'value' | 'onChange'> & { value: unknown; onChange: (v: unknown) => void; annotations: boolean }) {
  const emit = (fields: ParamField[]): JSONSchema | undefined => {
    const out = toJsonSchema(fields, { types, annotations });
    return Object.keys(out.properties ?? {}).length > 0 ? out : undefined;
  };
  const [state, setState] = useState(() => ({ source: value, fields: fromJsonSchema(value, { types }) }));
  let fields = state.fields;
  if (state.source !== value) {
    const ours = same(value, emit(state.fields));
    const next = { source: value, fields: ours ? state.fields : fromJsonSchema(value, { types }) };
    setState(next);
    fields = next.fields;
  }

  return (
    <ParamSchemaEditor
      {...rest}
      {...(types ? { types } : {})}
      value={fields}
      onChange={(next) => {
        const out = emit(next);
        setState({ source: out, fields: next });
        onChange(out);
      }}
    />
  );
}
