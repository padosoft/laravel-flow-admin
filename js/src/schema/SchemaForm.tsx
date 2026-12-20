import { useContext, useId, type JSX } from 'react';
import { useLabels } from '../labels/LabelsContext';
import type { FieldRenderer, JSONSchema, UiField, UiSchema } from '../types';
import { builtinRenderers } from './builtinRenderers';
import { FieldContext, FormReadOnlyContext, RenderersContext } from './fieldContext';

export interface SchemaFormProps {
  schema: JSONSchema;
  uiSchema?: UiSchema | undefined;
  value: Record<string, unknown>;
  onChange(v: Record<string, unknown>): void;
  renderers: Record<string, FieldRenderer>;
  readOnly?: boolean;
  /** JSON pointer → message, as returned by validateConfig(). */
  errors?: Record<string, string>;
}

const typeOf = (s: JSONSchema): string | undefined => (Array.isArray(s.type) ? s.type.find((t) => t !== 'null') : s.type);

/** Which builtin control a property gets when the uiSchema names none. */
export function inferRenderer(s: JSONSchema): keyof typeof builtinRenderers | 'object' {
  const type = typeOf(s);

  if (s['x-widget'] === 'param-schema') return 'param-schema';
  if (s.enum) return 'select';
  if (type === 'array' && s.items?.enum) return 'multiselect';
  if (type === 'string') return (s.maxLength ?? 0) > 200 ? 'textarea' : 'text';
  if (type === 'number' || type === 'integer') return 'number';
  if (type === 'boolean') return 'boolean';
  if (type === 'object' && s.properties) return 'object';

  return 'json';
}

const isUiField = (v: unknown): v is UiField => v !== null && typeof v === 'object' && typeof (v as { renderer?: unknown }).renderer === 'string';

/**
 * The control of `name` and the uiSchema of its children, merging the nested form
 * (`name: { child: {...} }`) with dotted path keys (`'name.child'`, which win).
 */
function uiEntryFor(uiSchema: UiSchema | undefined, name: string): { ui: UiField | undefined; children: UiSchema | undefined } {
  if (!uiSchema) return { ui: undefined, children: undefined };

  const own = Object.prototype.hasOwnProperty.call(uiSchema, name) ? uiSchema[name] : undefined;
  const ui = isUiField(own) ? own : undefined;
  const children: UiSchema = own && !ui && typeof own === 'object' ? { ...(own as UiSchema) } : {};
  const prefix = `${name}.`;

  for (const [key, entry] of Object.entries(uiSchema)) {
    if (key.startsWith(prefix) && key.length > prefix.length) children[key.slice(prefix.length)] = entry;
  }

  return { ui, children: Object.keys(children).length > 0 ? children : undefined };
}

function formatCount(n: number): string {
  const lang = typeof document !== 'undefined' && document.documentElement.lang ? document.documentElement.lang : undefined;

  return new Intl.NumberFormat(lang, { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions).format(n);
}

function Field({ name, schema, required, ui, childUi, value, onChange, renderers, errors, pointer }: {
  name: string;
  schema: JSONSchema;
  required: boolean;
  ui: UiField | undefined;
  childUi: UiSchema | undefined;
  value: unknown;
  onChange: (v: unknown) => void;
  renderers: Record<string, FieldRenderer>;
  errors: Record<string, string>;
  pointer: string;
}) {
  const t = useLabels();
  const id = useId();
  const title = schema.title ?? name;
  const error = errors[pointer];
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const inferred = ui ? null : inferRenderer(schema);
  const readOnly = useContext(FormReadOnlyContext);

  if (inferred === 'object') {
    const nested = value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

    return (
      <fieldset className="fs-fieldset">
        <legend className="fs-label">{title}</legend>
        <Fields schema={schema} uiSchema={childUi} value={nested} onChange={onChange} renderers={renderers} errors={errors} base={pointer} />
      </fieldset>
    );
  }

  const name_ = ui?.renderer ?? (inferred as string);
  const Control: FieldRenderer | undefined = renderers[name_] ?? (builtinRenderers as Record<string, FieldRenderer>)[name_];
  const describedBy = [schema.description ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;
  const length = typeof value === 'string' ? value.length : 0;

  return (
    <div className="fs-field" data-fs-field={name}>
      <label className="fs-label" htmlFor={id}>
        {title}
        {required ? (
          <span className="fs-required" title={t('field.required')} aria-hidden="true">
            {' *'}
          </span>
        ) : null}
      </label>
      <FieldContext.Provider value={{ id, describedBy, invalid: Boolean(error) }}>
        {Control ? (
          <Control value={value} onChange={onChange} schema={schema} props={readOnly ? { ...ui?.props, readOnly: true } : ui?.props} />
        ) : (
          <>
            <p className="fs-note fs-note--warn" role="status">
              {t('field.unknownRenderer', { name: name_ })}
            </p>
            <builtinRenderers.json value={value} onChange={onChange} schema={schema} />
          </>
        )}
      </FieldContext.Provider>
      {schema.maxLength !== undefined && !schema.writeOnly && typeOf(schema) === 'string' ? (
        <p className="fs-hint">{t('field.chars', { count: formatCount(length), max: formatCount(schema.maxLength) })}</p>
      ) : null}
      {schema.description ? (
        <p className="fs-hint" id={hintId}>
          {schema.description}
        </p>
      ) : null}
      {error ? (
        <p className="fs-error" id={errorId}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

function Fields({ schema, uiSchema, value, onChange, renderers, errors, base }: {
  schema: JSONSchema;
  uiSchema: UiSchema | undefined;
  value: Record<string, unknown>;
  onChange(v: Record<string, unknown>): void;
  renderers: Record<string, FieldRenderer>;
  errors: Record<string, string>;
  base: string;
}) {
  const required = new Set(schema.required ?? []);

  return (
    <>
      {Object.entries(schema.properties ?? {}).map(([name, prop]) => {
        const { ui, children } = uiEntryFor(uiSchema, name);

        return (
          <Field
            key={name}
            name={name}
            schema={prop}
            required={required.has(name)}
            ui={ui}
            childUi={children}
            value={value[name]}
            onChange={(v) => {
              const next = { ...value, [name]: v };
              if (v === undefined) delete next[name];
              onChange(next);
            }}
            renderers={renderers}
            errors={errors}
            pointer={`${base}/${name}`}
          />
        );
      })}
    </>
  );
}

/**
 * Renders a node config from its JSON schema. Controls come from the host
 * `renderers` (named in uiSchema) first, then the builtins; without a uiSchema
 * the schema type decides. Emits the whole config object on every change.
 */
export function SchemaForm({ schema, uiSchema, value, onChange, renderers, readOnly = false, errors = {} }: SchemaFormProps): JSX.Element {
  return (
    <RenderersContext.Provider value={renderers}>
      <FormReadOnlyContext.Provider value={readOnly}>
        <fieldset className="fs-form" disabled={readOnly}>
          <Fields schema={schema} uiSchema={uiSchema} value={value} onChange={readOnly ? () => undefined : onChange} renderers={renderers} errors={errors} base="" />
        </fieldset>
      </FormReadOnlyContext.Provider>
    </RenderersContext.Provider>
  );
}
