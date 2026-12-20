import type { JSONSchema, ParamField, ParamFieldOption, ParamTypeOption } from '../types';

/** Valid field key: a lowercase letter, then lowercase letters, digits and `_`. */
export const PARAM_KEY_PATTERN = /^[a-z][a-z0-9_]*$/;
/** Longest key `paramKeyFrom` generates and `validateParamFields` accepts. */
export const PARAM_KEY_MAX_LENGTH = 40;
/** Default `maxFields` of the editor. */
export const DEFAULT_MAX_PARAM_FIELDS = 12;

/**
 * Builtin field types, used when the host passes no `types`. Their visible labels come from the
 * `paramSchema.type.<value>` labels; the `label` here is the English fallback.
 */
export const defaultParamTypes: readonly ParamTypeOption[] = [
  { value: 'text', label: 'Text', schema: { type: 'string' } },
  { value: 'number', label: 'Number', schema: { type: 'number' } },
  { value: 'boolean', label: 'Yes / no', schema: { type: 'boolean' } },
  { value: 'choice', label: 'Choice', schema: { type: 'string' }, hasOptions: true },
  { value: 'list', label: 'List', schema: { type: 'array', items: { type: 'string' } } },
  { value: 'date', label: 'Date', schema: { type: 'string', format: 'date' } },
];

const fold = (s: string): string => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const typeOf = (s: JSONSchema | undefined): string | undefined => (Array.isArray(s?.type) ? s.type.find((t) => t !== 'null') : s?.type);

/** Readable label for a key without one (`serve_controllo` → `Serve controllo`). */
export function humanizeKey(key: string): string {
  const words = key.replace(/_+/g, ' ').trim();

  return words === '' ? '' : words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Turns whatever the user typed as a key into the key alphabet: lowercase, accents removed,
 * spaces and dashes become `_`, any other character is dropped. The result may still be
 * invalid (empty, or starting with a digit): `validateParamFields` reports it.
 */
export function sanitizeParamKey(typed: string): string {
  return fold(typed)
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

/**
 * A valid key generated from a label (`Giorno di inizio` → `giorno_di_inizio`), at most
 * `PARAM_KEY_MAX_LENGTH` characters, made unique against `taken` with `_2`, `_3`…
 */
export function paramKeyFrom(label: string, taken: Iterable<string> = []): string {
  let base = fold(label)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (base === '') base = 'field';
  if (!/^[a-z]/.test(base)) base = `f_${base}`;
  base = base.slice(0, PARAM_KEY_MAX_LENGTH).replace(/_+$/, '');

  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) {
    const suffix = `_${n}`;
    const candidate = base.slice(0, PARAM_KEY_MAX_LENGTH - suffix.length).replace(/_+$/, '') + suffix;
    if (!used.has(candidate)) return candidate;
  }
}

export type ParamFieldErrorCode =
  | 'keyRequired'
  | 'keyPattern'
  | 'keyDuplicate'
  | 'keyTooLong'
  | 'labelRequired'
  | 'typeUnknown'
  | 'optionsRequired'
  | 'optionDuplicate'
  | 'tooMany';

/** One problem of a field list. `index` is the field (null for the whole list); `code` names a `paramSchema.error.<code>` label. */
export interface ParamFieldError {
  index: number | null;
  field: 'key' | 'label' | 'type' | 'options' | 'fields';
  code: ParamFieldErrorCode;
}

export interface ParamSchemaOptions {
  /** Field types (default `defaultParamTypes`). */
  types?: readonly ParamTypeOption[] | undefined;
  /** Default 12. */
  maxFields?: number | undefined;
  /** `parameters` (default) requires a label on every field; `output` does not. */
  variant?: 'parameters' | 'output' | undefined;
}

/** Problems of a field list, in display order (empty = valid). */
export function validateParamFields(fields: readonly ParamField[], options: ParamSchemaOptions = {}): ParamFieldError[] {
  const types = options.types ?? defaultParamTypes;
  const max = options.maxFields ?? DEFAULT_MAX_PARAM_FIELDS;
  const errors: ParamFieldError[] = [];
  const counts = new Map<string, number>();
  for (const f of fields) counts.set(f.key, (counts.get(f.key) ?? 0) + 1);

  fields.forEach((f, index) => {
    if (f.key === '') errors.push({ index, field: 'key', code: 'keyRequired' });
    else if (!PARAM_KEY_PATTERN.test(f.key)) errors.push({ index, field: 'key', code: 'keyPattern' });
    else if (f.key.length > PARAM_KEY_MAX_LENGTH) errors.push({ index, field: 'key', code: 'keyTooLong' });
    else if ((counts.get(f.key) ?? 0) > 1) errors.push({ index, field: 'key', code: 'keyDuplicate' });

    if (options.variant !== 'output' && f.label.trim() === '') errors.push({ index, field: 'label', code: 'labelRequired' });

    const type = types.find((t) => t.value === f.type);
    if (!type) {
      errors.push({ index, field: 'type', code: 'typeUnknown' });
    } else if (type.hasOptions) {
      const values = (f.options ?? []).map((o) => o.value.trim()).filter((v) => v !== '');
      if (values.length === 0) errors.push({ index, field: 'options', code: 'optionsRequired' });
      else if (new Set(values).size !== values.length) errors.push({ index, field: 'options', code: 'optionDuplicate' });
    }
  });

  if (fields.length > max) errors.push({ index: null, field: 'fields', code: 'tooMany' });

  return errors;
}

export interface ToJsonSchemaOptions {
  types?: readonly ParamTypeOption[] | undefined;
  /**
   * `true` (default): `title` (label), `description` (note), `default`, `x-param-type` and, for
   * options with their own label, `x-enum-labels`. `false`: only the type's keywords, `enum` and
   * `description` (from the note), for consumers that accept a closed subset of JSON Schema.
   */
  annotations?: boolean | undefined;
}

/**
 * The field list as one JSON Schema object (`{type: 'object', properties, required?}`), in list
 * order. Fields without a valid, unique key are left out (the editor keeps them until fixed).
 */
export function toJsonSchema(fields: readonly ParamField[], options: ToJsonSchemaOptions = {}): JSONSchema {
  const types = options.types ?? defaultParamTypes;
  const annotations = options.annotations ?? true;
  const properties: Record<string, JSONSchema> = {};
  const required: string[] = [];

  for (const f of fields) {
    if (!PARAM_KEY_PATTERN.test(f.key) || f.key.length > PARAM_KEY_MAX_LENGTH || Object.prototype.hasOwnProperty.call(properties, f.key)) continue;
    const type = types.find((t) => t.value === f.type);
    const prop: JSONSchema = structuredClone(type?.schema ?? { type: 'string' });

    if (type?.hasOptions) {
      const opts = uniqueOptions(f.options ?? []);
      if (opts.length > 0) {
        const values = opts.map((o) => o.value);
        if (typeOf(prop) === 'array') prop.items = { ...(prop.items ?? { type: 'string' }), enum: values };
        else prop.enum = values;
        if (annotations && opts.some((o) => o.label !== o.value)) prop['x-enum-labels'] = Object.fromEntries(opts.map((o) => [o.value, o.label]));
      }
    }

    const note = f.note?.trim() ?? '';
    if (annotations) {
      if (f.label.trim() !== '') prop.title = f.label.trim();
      if (note !== '') prop.description = note;
      if (f.default !== undefined && f.default !== null && f.default !== '') prop.default = f.default;
      prop['x-param-type'] = f.type;
    } else if (note !== '') {
      prop.description = note;
    }

    properties[f.key] = prop;
    if (f.required) required.push(f.key);
  }

  return required.length > 0 ? { type: 'object', properties, required } : { type: 'object', properties };
}

function uniqueOptions(options: readonly ParamFieldOption[]): ParamFieldOption[] {
  const seen = new Set<string>();
  const out: ParamFieldOption[] = [];
  for (const o of options) {
    const value = o.value.trim();
    if (value === '' || seen.has(value)) continue;
    seen.add(value);
    out.push({ value, label: o.label.trim() === '' ? value : o.label.trim() });
  }

  return out;
}

/** The type of a JSON Schema property: `x-param-type` when known, else the first type whose schema matches. */
function matchType(prop: JSONSchema, types: readonly ParamTypeOption[]): string {
  const declared = prop['x-param-type'];
  if (typeof declared === 'string' && types.some((t) => t.value === declared)) return declared;

  const hasEnum = Array.isArray(prop.enum) || Array.isArray(prop.items?.enum);
  const fits = (t: ParamTypeOption, strictFormat: boolean): boolean => {
    const s = t.schema ?? { type: 'string' };
    if (typeOf(s) !== typeOf(prop)) return false;
    if (Boolean(t.hasOptions) !== hasEnum) return false;
    if (s.items?.type !== undefined && s.items.type !== prop.items?.type) return false;
    if (strictFormat ? s.format !== prop.format : s.format !== undefined && s.format !== prop.format) return false;

    return true;
  };

  return (types.find((t) => fits(t, true)) ?? types.find((t) => fits(t, false)) ?? types.find((t) => typeOf(t.schema ?? { type: 'string' }) === typeOf(prop)) ?? types[0])?.value ?? 'text';
}

/**
 * The field list of a JSON Schema object (inverse of `toJsonSchema`). Without `title` the label
 * is the key made readable; `description` becomes the note. Anything else returns `[]`.
 */
export function fromJsonSchema(schema: unknown, options: { types?: readonly ParamTypeOption[] | undefined } = {}): ParamField[] {
  if (schema === null || typeof schema !== 'object' || Array.isArray(schema)) return [];
  const s = schema as JSONSchema;
  if (s.properties === null || typeof s.properties !== 'object' || Array.isArray(s.properties)) return [];
  const types = options.types ?? defaultParamTypes;
  const required = new Set(Array.isArray(s.required) ? s.required : []);

  return Object.entries(s.properties).map(([key, raw]) => {
    const prop: JSONSchema = raw !== null && typeof raw === 'object' ? raw : {};
    const field: ParamField = {
      key,
      type: matchType(prop, types),
      label: typeof prop.title === 'string' && prop.title !== '' ? prop.title : humanizeKey(key),
    };
    if (required.has(key)) field.required = true;
    if (typeof prop.description === 'string' && prop.description !== '') field.note = prop.description;
    if (prop.default !== undefined) field.default = prop.default;

    const values = Array.isArray(prop.enum) ? prop.enum : Array.isArray(prop.items?.enum) ? prop.items.enum : null;
    if (values) {
      const names = prop['x-enum-labels'] !== null && typeof prop['x-enum-labels'] === 'object' ? (prop['x-enum-labels'] as Record<string, unknown>) : {};
      field.options = values.map((v) => ({ value: String(v), label: typeof names[String(v)] === 'string' ? (names[String(v)] as string) : String(v) }));
    }

    return field;
  });
}
