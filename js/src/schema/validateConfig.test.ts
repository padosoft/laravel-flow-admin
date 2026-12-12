import { afterEach, describe, expect, it, vi } from 'vitest';
import type { JSONSchema } from '../types';
import { validateConfig, validateConfigDetailed } from './validateConfig';

const s: JSONSchema = {
  type: 'object',
  required: ['prompt'],
  properties: {
    prompt: { type: 'string', maxLength: 10 },
    timeout: { type: 'integer', maximum: 60 },
    auth: { type: 'object', properties: { user: { type: 'string', minLength: 2 } } },
    token: { type: 'string', writeOnly: true },
  },
};

describe('validateConfig', () => {
  it('reports required and maximum with pointer paths', () => {
    expect(validateConfig(s, { timeout: 99 })).toEqual({ '/prompt': expect.any(String), '/timeout': expect.any(String) });
  });

  it('returns an empty map for a valid value', () => {
    expect(validateConfig(s, { prompt: 'ok', timeout: 5 })).toEqual({});
  });

  it('reports nested errors', () => {
    expect(Object.keys(validateConfig(s, { prompt: 'x', auth: { user: 'a' } }))).toEqual(['/auth/user']);
  });

  it('exposes keyword and params for localisation', () => {
    expect(validateConfigDetailed(s, { prompt: 'x', timeout: 99 })).toEqual([{ pointer: '/timeout', keyword: 'maximum', params: { comparison: '<=', limit: 60 }, message: expect.any(String) }]);
  });

  it('caches the compiled validator per schema object', () => {
    const a = validateConfig(s, {});
    expect(validateConfig(s, {})).toEqual(a);
  });

  it('tolerates an empty or non-object schema', () => {
    expect(validateConfig({}, { anything: 1 })).toEqual({});
  });

  it('an empty PHP array config counts as an empty object', () => {
    expect(validateConfig({ type: 'object' }, [])).toEqual({});
  });

  it('a required writeOnly field is not reported missing (the server withholds it)', () => {
    const schema: JSONSchema = { type: 'object', required: ['token', 'url'], properties: { token: { type: 'string', writeOnly: true }, url: { type: 'string' } } };
    expect(validateConfig(schema, {})).toEqual({ '/url': expect.any(String) });
  });
});

describe('validateConfig without eval (CSP without unsafe-eval)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('never generates code: validation works with Function and eval disabled', async () => {
    const blocked = (): never => {
      throw new EvalError('Refused to evaluate a string as JavaScript (CSP)');
    };
    vi.stubGlobal('Function', new Proxy(Function, { construct: blocked, apply: blocked }));
    vi.stubGlobal('eval', blocked);
    expect(() => new Function('return 1')).toThrow(EvalError);

    vi.resetModules();
    const fresh = await import('./validateConfig');
    const schema: JSONSchema = { type: 'object', required: ['url'], properties: { url: { type: 'string', pattern: '^https://' }, retries: { type: 'integer', maximum: 3 } } };

    expect(fresh.validateConfig(schema, { retries: 9 })).toEqual({ '/url': "must have required property 'url'", '/retries': 'must be <= 3' });
    expect(fresh.validateConfig(schema, { url: 'http://x' })).toEqual({ '/url': 'must match pattern "^https://"' });
    expect(fresh.validateConfig(schema, { url: 'https://x' })).toEqual({});
  });
});

describe('validateConfig keeps the ajv keywords, params and messages', () => {
  const detailed = (schema: JSONSchema, value: unknown) => validateConfigDetailed(schema, value).map(({ pointer, keyword, params, message }) => [pointer, keyword, params, message]);

  it('maps the common keywords', () => {
    const schema: JSONSchema = {
      type: 'object',
      additionalProperties: false,
      properties: {
        name: { type: 'string', minLength: 2, maxLength: 4 },
        kind: { enum: ['a', 'b'] },
        fixed: { const: 'x' },
        n: { type: ['integer', 'null'], minimum: 1, multipleOf: 2 },
        tags: { type: 'array', maxItems: 1 },
        mail: { type: 'string', format: 'email' },
      },
    };

    expect(detailed(schema, { name: 'abcdef', kind: 'c', fixed: 'y', n: 3, tags: [1, 2], mail: 'not-an-email', extra: 1 })).toEqual([
      ['/name', 'maxLength', { limit: 4 }, 'must NOT have more than 4 characters'],
      ['/kind', 'enum', { allowedValues: ['a', 'b'] }, 'must be equal to one of the allowed values'],
      ['/fixed', 'const', { allowedValue: 'x' }, 'must be equal to constant'],
      ['/n', 'multipleOf', { multipleOf: 2 }, 'must be multiple of 2'],
      ['/tags', 'maxItems', { limit: 1 }, 'must NOT have more than 1 items'],
      ['/', 'additionalProperties', { additionalProperty: 'extra' }, 'must NOT have additional properties'],
    ]);
    expect(detailed(schema, { n: 'x' })).toEqual([['/n', 'type', { type: 'integer,null' }, 'must be integer,null']]);
  });

  it('maps combinators and local $refs', () => {
    const schema: JSONSchema = {
      type: 'object',
      definitions: { big: { type: 'integer', minimum: 5 } },
      properties: { r: { $ref: '#/definitions/big' }, o: { oneOf: [{ type: 'number' }, { type: 'integer' }] }, z: { not: { type: 'string' } } },
    };

    expect(detailed(schema, { r: 2, o: 1, z: 's' })).toEqual([
      ['/r', 'minimum', { comparison: '>=', limit: 5 }, 'must be >= 5'],
      ['/o', 'oneOf', { passingSchemas: [0, 1] }, 'must match exactly one schema in oneOf'],
      ['/z', 'not', {}, 'must NOT be valid'],
    ]);
  });

  it('a schema with a dangling $ref validates nothing', () => {
    expect(validateConfig({ type: 'object', properties: { a: { $ref: '#/definitions/missing' } } }, { a: 1 })).toEqual({});
  });
});
