import { describe, expect, it } from 'vitest';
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
