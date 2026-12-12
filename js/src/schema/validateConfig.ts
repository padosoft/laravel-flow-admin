import { Validator, type OutputUnit } from '@cfworker/json-schema';
import type { JSONSchema } from '../types';

/*
 * An interpreted validator (no `new Function`/`eval`), so config validation keeps
 * working under a Content-Security-Policy without 'unsafe-eval'. Keywords, params
 * and messages are reported in the same shape (and English wording) as ajv v8,
 * which earlier versions used, so hosts that localise by keyword/params keep working.
 */

type Schema = Record<string, unknown>;
interface Compiled {
  root: Schema;
  validator: Validator;
}

const compiled = new WeakMap<object, Compiled | null>();

export interface ConfigError {
  /** JSON pointer of the offending field, e.g. `/timeout`. */
  pointer: string;
  keyword: string;
  params: Record<string, unknown>;
  message: string;
}

const isSchema = (v: unknown): v is Schema => v !== null && typeof v === 'object' && !Array.isArray(v);

const mapValues = (v: unknown, f: (s: unknown) => unknown): unknown => (isSchema(v) ? Object.fromEntries(Object.entries(v).map(([k, s]) => [k, f(s)])) : v);

/**
 * Prepares the schema for validation: drops `required` entries for writeOnly
 * properties (the server withholds their values) and the `format` keyword
 * (formats are annotations here, as with ajv's `validateFormats: false`).
 */
function prepare(schema: unknown): unknown {
  if (!isSchema(schema)) return schema;

  const out: Schema = { ...schema };
  delete out.format;

  for (const key of ['properties', 'patternProperties', '$defs', 'definitions', 'dependentSchemas']) {
    if (key in out) out[key] = mapValues(out[key], prepare);
  }
  for (const key of ['items', 'prefixItems', 'allOf', 'anyOf', 'oneOf']) {
    if (Array.isArray(out[key])) out[key] = (out[key] as unknown[]).map(prepare);
    else if (key in out) out[key] = prepare(out[key]);
  }
  for (const key of ['additionalProperties', 'additionalItems', 'unevaluatedProperties', 'unevaluatedItems', 'contains', 'propertyNames', 'not', 'if', 'then', 'else']) {
    if (key in out) out[key] = prepare(out[key]);
  }

  const properties = isSchema(schema.properties) ? schema.properties : null;
  if (properties && Array.isArray(schema.required)) {
    out.required = (schema.required as unknown[]).filter((k) => !(typeof k === 'string' && isSchema(properties[k]) && properties[k].writeOnly === true));
  }

  return out;
}

function compiledFor(schema: JSONSchema): Compiled | null {
  if (!compiled.has(schema)) {
    try {
      const root = prepare(schema) as Schema;
      compiled.set(schema, { root, validator: new Validator(root, '7', false) });
    } catch {
      // An unusable schema never blocks editing: it simply validates nothing.
      compiled.set(schema, null);
    }
  }

  return compiled.get(schema) ?? null;
}

/** `#/a/b~1c` (URI-encoded) → `/a/b~1c`; the root is ''. */
function toPointer(location: string): string {
  return decodeURIComponent(location.replace(/^#/, ''));
}

const unescape = (s: string): string => s.replace(/~1/g, '/').replace(/~0/g, '~');

/** The schema value at a keyword location, following local `$ref`s; undefined when unknown. */
function valueAt(root: Schema, keywordLocation: string, depth = 0): unknown {
  if (depth > 32) return undefined;
  let node: unknown = root;
  for (const raw of toPointer(keywordLocation).split('/').slice(1)) {
    const segment = unescape(raw);
    if (segment === '$ref' && isSchema(node) && typeof node.$ref === 'string') {
      if (!node.$ref.startsWith('#')) return undefined;
      node = valueAt(root, node.$ref, depth + 1);
      continue;
    }
    if (Array.isArray(node)) node = node[Number(segment)];
    else if (isSchema(node)) node = node[segment];
    else return undefined;
  }

  return node;
}

const quoted = (message: string): string[] => [...message.matchAll(/"([^"]*)"/g)].map((m) => m[1] ?? '');

/** Wrapper keywords whose failure is fully explained by the nested errors (ajv reports only those). */
const WRAPPERS = new Set(['properties', 'patternProperties', 'items', 'prefixItems', 'allOf', '$ref', '$recursiveRef', 'dependentSchemas', 'unevaluatedItems']);

type AjvError = Omit<ConfigError, 'pointer'> & { instancePath: string };

/** The instance value at a JSON pointer. */
function instanceAt(subject: unknown, pointer: string): unknown {
  let node = subject;
  for (const raw of pointer.split('/').slice(1)) {
    if (node === null || typeof node !== 'object') return undefined;
    node = (node as Record<string, unknown>)[unescape(raw)];
  }

  return node;
}

/** Indexes of the oneOf branches the instance matches (ajv reports them when more than one does). */
function passingSchemas(branches: unknown, root: Schema, instance: unknown): number[] | null {
  if (!Array.isArray(branches)) return null;
  const passing = branches.flatMap((branch, i) => {
    // Local $refs resolve against the root definitions.
    const schema = isSchema(branch) ? { definitions: root.definitions, $defs: root.$defs, ...branch } : branch;
    try {
      return new Validator(schema as Schema | boolean, '7', true).validate(instance).valid ? [i] : [];
    } catch {
      return [];
    }
  });

  return passing.length > 1 ? passing : null;
}

function toAjv(unit: OutputUnit, root: Schema, subject: unknown): AjvError | null {
  const instancePath = toPointer(unit.instanceLocation);
  const value = valueAt(root, unit.keywordLocation);
  const at = (keyword: string, params: Record<string, unknown>, message: string): AjvError => ({ instancePath, keyword, params, message });
  const limit = (comparison: string): AjvError => at(unit.keyword, { comparison, limit: value }, `must be ${comparison} ${String(value)}`);
  const count = (more: boolean, what: string): AjvError => at(unit.keyword, { limit: value }, `must NOT have ${more ? 'more' : 'fewer'} than ${String(value)} ${what}`);

  switch (unit.keyword) {
    case 'type': {
      const type = Array.isArray(value) ? value.join(',') : String(value);
      return at('type', { type }, `must be ${type}`);
    }
    case 'required': {
      const missingProperty = quoted(unit.error)[0] ?? '';
      return at('required', { missingProperty }, `must have required property '${missingProperty}'`);
    }
    case 'maximum':
      return limit('<=');
    case 'minimum':
      return limit('>=');
    case 'exclusiveMaximum':
      return limit('<');
    case 'exclusiveMinimum':
      return limit('>');
    case 'maxLength':
      return count(true, 'characters');
    case 'minLength':
      return count(false, 'characters');
    case 'maxItems':
      return count(true, 'items');
    case 'minItems':
      return count(false, 'items');
    case 'maxProperties':
      return count(true, 'properties');
    case 'minProperties':
      return count(false, 'properties');
    case 'enum':
      return at('enum', { allowedValues: value }, 'must be equal to one of the allowed values');
    case 'const':
      return at('const', { allowedValue: value }, 'must be equal to constant');
    case 'pattern':
      return at('pattern', { pattern: value }, `must match pattern "${String(value)}"`);
    case 'multipleOf':
      return at('multipleOf', { multipleOf: value }, `must be multiple of ${String(value)}`);
    case 'uniqueItems': {
      const [j, i] = (unit.error.match(/\d+/g) ?? []).map(Number);
      return at('uniqueItems', { i, j }, `must NOT have duplicate items (items ## ${String(j)} and ${String(i)} are identical)`);
    }
    case 'anyOf':
      return at('anyOf', {}, 'must match a schema in anyOf');
    case 'oneOf':
      return at('oneOf', { passingSchemas: passingSchemas(value, root, instanceAt(subject, instancePath)) }, 'must match exactly one schema in oneOf');
    case 'not':
      return at('not', {}, 'must NOT be valid');
    case 'if': {
      const failingKeyword = unit.error.includes('"else"') ? 'else' : 'then';
      return at('if', { failingKeyword }, `must match "${failingKeyword}" schema`);
    }
    case 'contains': {
      const min = valueAt(root, unit.keywordLocation.replace(/contains$/, 'minContains'));
      const minContains = typeof min === 'number' ? min : 1;
      return at('contains', { minContains }, `must contain at least ${minContains} valid item(s)`);
    }
    case 'propertyNames': {
      const propertyName = quoted(unit.error)[0] ?? '';
      return at('propertyNames', { propertyName }, 'property name must be valid');
    }
    case 'dependentRequired':
    case 'dependencies': {
      if (!unit.error.includes('does not have')) return null; // a schema dependency: the nested errors explain it
      const [property = '', missingProperty = ''] = quoted(unit.error);
      return at('dependencies', { property, missingProperty, deps: missingProperty, depsCount: 1 }, `must have property ${missingProperty} when property ${property} is present`);
    }
    case 'additionalProperties':
    case 'unevaluatedProperties': {
      if (value !== false) return null; // a schema: the nested errors explain it
      const property = quoted(unit.error)[0] ?? '';
      return unit.keyword === 'additionalProperties'
        ? at('additionalProperties', { additionalProperty: property }, 'must NOT have additional properties')
        : at('unevaluatedProperties', { unevaluatedProperty: property }, 'must NOT have unevaluated properties');
    }
    case 'additionalItems':
      return value === false ? at('additionalItems', { limit: null }, 'must NOT have more items') : null;
    case 'false':
      return at('false schema', {}, 'boolean schema is false');
    default:
      return WRAPPERS.has(unit.keyword) ? null : at(unit.keyword, {}, unit.error);
  }
}

function pointerOf(e: AjvError): string {
  if (e.keyword === 'required' && typeof e.params.missingProperty === 'string') {
    return `${e.instancePath}/${e.params.missingProperty}`;
  }

  return e.instancePath === '' ? '/' : e.instancePath;
}

const encodeSegment = (key: string): string => encodeURI(key.replace(/~/g, '~0').replace(/\//g, '~1')).replace(/#/g, '%23');

/** Every violation with keyword and params, so the UI can show a localised message. */
export function validateConfigDetailed(schema: JSONSchema, value: unknown): ConfigError[] {
  const c = compiledFor(schema);
  if (!c) return [];

  // PHP encodes an empty map as `[]`: for an object schema that is an empty config.
  const subject = Array.isArray(value) && value.length === 0 && schema.type === 'object' ? {} : value;

  let result;
  try {
    result = c.validator.validate(subject);
  } catch {
    return [];
  }
  if (result.valid) return [];
  // A dangling $ref makes the schema unusable: validate nothing rather than block editing.
  if (result.errors.some((u) => u.error.startsWith('Unresolved $ref'))) return [];

  const out: ConfigError[] = [];
  // Instance locations already reported through an `additionalProperties: false` error.
  const explained = new Set<string>();

  for (const unit of result.errors) {
    if (unit.keyword === 'false' && explained.has(unit.instanceLocation)) continue;
    const e = toAjv(unit, c.root, subject);
    if (!e) continue;
    const extra = e.params.additionalProperty ?? e.params.unevaluatedProperty;
    if (typeof extra === 'string') explained.add(`${unit.instanceLocation}/${encodeSegment(extra)}`);
    out.push({ pointer: pointerOf(e), keyword: e.keyword, params: e.params, message: e.message });
  }

  return out;
}

/** Pointer → message (all errors); the first violation per field wins. Empty when valid. */
export function validateConfig(schema: JSONSchema, value: unknown): Record<string, string> {
  const out: Record<string, string> = {};

  for (const e of validateConfigDetailed(schema, value)) {
    out[e.pointer] ??= e.message;
  }

  return out;
}
