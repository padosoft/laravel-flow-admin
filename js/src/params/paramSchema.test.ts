import { describe, expect, it } from 'vitest';
import type { ParamField, ParamTypeOption } from '../types';
import { PARAM_KEY_MAX_LENGTH, fromJsonSchema, humanizeKey, paramKeyFrom, sanitizeParamKey, toJsonSchema, validateParamFields } from './paramSchema';

/** The closed output subset of an AI step: text, choice, yes/no, list, number. */
const aiTypes: ParamTypeOption[] = [
  { value: 'text', label: 'Testo', schema: { type: 'string' } },
  { value: 'choice', label: 'Scelta', schema: { type: 'string' }, hasOptions: true },
  { value: 'yesno', label: 'Sì / no', schema: { type: 'boolean' } },
  { value: 'list', label: 'Elenco', schema: { type: 'array', items: { type: 'string' } } },
  { value: 'number', label: 'Numero', schema: { type: 'number' } },
];

describe('paramKeyFrom', () => {
  it('turns a label into a valid key, folding accents and punctuation', () => {
    expect(paramKeyFrom('Giorno di inizio')).toBe('giorno_di_inizio');
    expect(paramKeyFrom('  Gravità (stima)! ')).toBe('gravita_stima');
    expect(paramKeyFrom('Città / Sede')).toBe('citta_sede');
  });

  it('starts with a letter and has a fallback for empty labels', () => {
    expect(paramKeyFrom('2 settimane')).toBe('f_2_settimane');
    expect(paramKeyFrom('***')).toBe('field');
  });

  it('is unique against the taken keys and never longer than the limit', () => {
    expect(paramKeyFrom('Mese', ['mese'])).toBe('mese_2');
    expect(paramKeyFrom('Mese', ['mese', 'mese_2'])).toBe('mese_3');
    const long = paramKeyFrom('a'.repeat(80));
    expect(long).toHaveLength(PARAM_KEY_MAX_LENGTH);
    const again = paramKeyFrom('a'.repeat(80), [long]);
    expect(again.length).toBeLessThanOrEqual(PARAM_KEY_MAX_LENGTH);
    expect(again.endsWith('_2')).toBe(true);
  });
});

describe('sanitizeParamKey / humanizeKey', () => {
  it('keeps only the key alphabet while typing', () => {
    expect(sanitizeParamKey('Persone Coinvolte')).toBe('persone_coinvolte');
    expect(sanitizeParamKey('gravità-alta!')).toBe('gravita_alta');
  });

  it('makes a key readable', () => {
    expect(humanizeKey('serve_controllo')).toBe('Serve controllo');
    expect(humanizeKey('')).toBe('');
  });
});

describe('validateParamFields', () => {
  const ok: ParamField = { key: 'mese', type: 'text', label: 'Mese' };

  it('accepts a valid list', () => {
    expect(validateParamFields([ok])).toEqual([]);
  });

  it('reports key, label, type and option problems by field', () => {
    const errors = validateParamFields([
      { key: '', type: 'text', label: '' },
      { key: '1abc', type: 'text', label: 'A' },
      { key: 'dup', type: 'text', label: 'B' },
      { key: 'dup', type: 'nope', label: 'C' },
      { key: 'scelta', type: 'choice', label: 'D', options: [] },
      { key: 'scelta2', type: 'choice', label: 'E', options: [{ value: 'x', label: 'x' }, { value: 'x', label: 'X' }] },
      { key: 'a'.repeat(41), type: 'text', label: 'F' },
    ]);
    expect(errors).toEqual([
      { index: 0, field: 'key', code: 'keyRequired' },
      { index: 0, field: 'label', code: 'labelRequired' },
      { index: 1, field: 'key', code: 'keyPattern' },
      { index: 2, field: 'key', code: 'keyDuplicate' },
      { index: 3, field: 'key', code: 'keyDuplicate' },
      { index: 3, field: 'type', code: 'typeUnknown' },
      { index: 4, field: 'options', code: 'optionsRequired' },
      { index: 5, field: 'options', code: 'optionDuplicate' },
      { index: 6, field: 'key', code: 'keyTooLong' },
    ]);
  });

  it('the output variant needs no label; the list has a maximum', () => {
    expect(validateParamFields([{ key: 'causa', type: 'text', label: '' }], { variant: 'output', types: aiTypes })).toEqual([]);
    const many = Array.from({ length: 3 }, (_, i) => ({ key: `k${i}`, type: 'text', label: `K${i}` }));
    expect(validateParamFields(many, { maxFields: 2 })).toEqual([{ index: null, field: 'fields', code: 'tooMany' }]);
  });
});

describe('toJsonSchema / fromJsonSchema', () => {
  const fields: ParamField[] = [
    { key: 'causa', type: 'text', label: '', note: 'Causa probabile', required: true },
    { key: 'gravita', type: 'choice', label: '', note: 'Quanto è grave', options: ['Bassa', 'Media', 'Alta'].map((v) => ({ value: v, label: v })) },
    { key: 'serve_controllo', type: 'yesno', label: '', note: 'Da vedere a mano' },
    { key: 'persone_coinvolte', type: 'list', label: '', note: 'Solo sigle, mai nomi' },
  ];

  it('without annotations emits only the closed subset (type, enum, items, description, required)', () => {
    expect(toJsonSchema(fields, { types: aiTypes, annotations: false })).toEqual({
      type: 'object',
      properties: {
        causa: { type: 'string', description: 'Causa probabile' },
        gravita: { type: 'string', enum: ['Bassa', 'Media', 'Alta'], description: 'Quanto è grave' },
        serve_controllo: { type: 'boolean', description: 'Da vedere a mano' },
        persone_coinvolte: { type: 'array', items: { type: 'string' }, description: 'Solo sigle, mai nomi' },
      },
      required: ['causa'],
    });
  });

  it('round-trips a closed schema back to the same fields', () => {
    const schema = toJsonSchema(fields, { types: aiTypes, annotations: false });
    const back = fromJsonSchema(schema, { types: aiTypes });
    expect(back.map((f) => [f.key, f.type, f.note, f.required ?? false])).toEqual(fields.map((f) => [f.key, f.type, f.note, f.required ?? false]));
    expect(back[1]!.options).toEqual(fields[1]!.options);
    expect(back[0]!.label).toBe('Causa');
    expect(toJsonSchema(back, { types: aiTypes, annotations: false })).toEqual(schema);
  });

  it('with annotations keeps label, default, the field type and option labels', () => {
    const types: ParamTypeOption[] = [
      { value: 'text', label: 'Testo', schema: { type: 'string' } },
      { value: 'choice', label: 'Scelta', schema: { type: 'string' }, hasOptions: true },
      { value: 'days', label: 'Giorni', schema: { type: 'array', items: { type: 'string' } }, hasOptions: true },
    ];
    const params: ParamField[] = [
      { key: 'mese', type: 'text', label: 'Mese', required: true, default: 'previous_month', note: 'Mese da controllare' },
      { key: 'tipo', type: 'choice', label: 'Tipo', options: [{ value: 'a', label: 'Assenze' }, { value: 'p', label: 'Presenze' }] },
      { key: 'giorni', type: 'days', label: 'Giorni', options: [{ value: 'lun', label: 'lun' }] },
    ];
    const schema = toJsonSchema(params, { types });
    expect(schema.properties!.mese).toEqual({ type: 'string', title: 'Mese', description: 'Mese da controllare', default: 'previous_month', 'x-param-type': 'text' });
    expect(schema.properties!.tipo).toMatchObject({ enum: ['a', 'p'], 'x-enum-labels': { a: 'Assenze', p: 'Presenze' }, 'x-param-type': 'choice' });
    expect(schema.properties!.giorni).toEqual({ type: 'array', items: { type: 'string', enum: ['lun'] }, title: 'Giorni', 'x-param-type': 'days' });
    expect(schema.required).toEqual(['mese']);
    expect(fromJsonSchema(schema, { types })).toEqual(params);
  });

  it('leaves out fields without a valid, unique key and omits required when empty', () => {
    const schema = toJsonSchema([
      { key: '', type: 'text', label: 'Nuovo' },
      { key: 'a', type: 'text', label: 'A' },
      { key: 'a', type: 'text', label: 'A again' },
    ]);
    expect(Object.keys(schema.properties!)).toEqual(['a']);
    expect(schema).not.toHaveProperty('required');
  });

  it('matches types by structure when the schema carries no field type', () => {
    const types: ParamTypeOption[] = [
      { value: 'text', label: 'Text', schema: { type: 'string' } },
      { value: 'date', label: 'Date', schema: { type: 'string', format: 'date' } },
      { value: 'month', label: 'Month', schema: { type: 'string', format: 'month' } },
    ];
    const back = fromJsonSchema({ type: 'object', properties: { a: { type: 'string', format: 'date' }, b: { type: 'string' }, c: { type: 'string', format: 'other' } } }, { types });
    expect(back.map((f) => f.type)).toEqual(['date', 'text', 'text']);
  });

  it('anything that is not an object schema gives no fields', () => {
    expect(fromJsonSchema(undefined)).toEqual([]);
    expect(fromJsonSchema('x')).toEqual([]);
    expect(fromJsonSchema([])).toEqual([]);
    expect(fromJsonSchema({ type: 'object' })).toEqual([]);
  });
});
