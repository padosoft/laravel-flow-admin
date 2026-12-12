import Ajv, { type ErrorObject, type ValidateFunction } from 'ajv';
import type { JSONSchema } from '../types';

const ajv = new Ajv({ allErrors: true, strict: false, validateFormats: false });
const compiled = new WeakMap<object, ValidateFunction | null>();

export interface ConfigError {
  /** JSON pointer of the offending field, e.g. `/timeout`. */
  pointer: string;
  keyword: string;
  params: Record<string, unknown>;
  message: string;
}

function validatorFor(schema: JSONSchema): ValidateFunction | null {
  if (!compiled.has(schema)) {
    try {
      compiled.set(schema, ajv.compile(schema));
    } catch {
      // An uncompilable schema never blocks editing: it simply validates nothing.
      compiled.set(schema, null);
    }
  }

  return compiled.get(schema) ?? null;
}

function pointerOf(e: ErrorObject): string {
  if (e.keyword === 'required' && typeof e.params.missingProperty === 'string') {
    return `${e.instancePath}/${e.params.missingProperty}`;
  }

  return e.instancePath === '' ? '/' : e.instancePath;
}

/** Every violation with keyword and params, so the UI can show a localised message. */
export function validateConfigDetailed(schema: JSONSchema, value: unknown): ConfigError[] {
  const validate = validatorFor(schema);

  if (!validate || validate(value)) return [];

  return (validate.errors ?? []).map((e) => ({ pointer: pointerOf(e), keyword: e.keyword, params: { ...e.params }, message: e.message ?? e.keyword }));
}

/** Pointer → message (ajv, allErrors); the first violation per field wins. Empty when valid. */
export function validateConfig(schema: JSONSchema, value: unknown): Record<string, string> {
  const out: Record<string, string> = {};

  for (const e of validateConfigDetailed(schema, value)) {
    out[e.pointer] ??= e.message;
  }

  return out;
}
