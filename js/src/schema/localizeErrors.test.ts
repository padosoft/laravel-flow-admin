import { describe, expect, it } from 'vitest';
import { defaultLabels, type StudioLabels } from '../labels/defaultLabels';
import { interpolate, type Translate } from '../labels/LabelsContext';
import { localizeConfigErrors } from './localizeErrors';
import { validateConfigDetailed } from './validateConfig';

const tr = (labels: Partial<StudioLabels> = {}): Translate => (key, vars) => interpolate({ ...defaultLabels, ...labels }[key], vars);

describe('localizeConfigErrors', () => {
  const schema = { type: 'object', required: ['url'], properties: { url: { type: 'string' }, n: { type: 'integer', maximum: 3 }, tags: { type: 'array', maxItems: 1 }, k: { enum: ['a', 'b'] }, x: { type: 'string' } } };

  it('maps keyword and params to the label of the host language', () => {
    const errors = validateConfigDetailed(schema, { n: 9, tags: [1, 2], k: 'z', x: 5 });
    expect(localizeConfigErrors(errors, tr())).toEqual({
      '/url': 'This field is required',
      '/n': 'Must be at most 3',
      '/tags': 'Choose at most 1 items',
      '/k': 'Choose one of the allowed values',
      '/x': 'Must be of type string',
    });
    expect(localizeConfigErrors(errors, tr({ 'validation.maximum': 'Al massimo {limit}' }))['/n']).toBe('Al massimo 3');
  });

  it('a keyword without a label falls back to field.invalid', () => {
    const errors = validateConfigDetailed({ type: 'object', properties: { o: { oneOf: [{ type: 'string' }, { type: 'string' }] } } }, { o: 'x' });
    expect(localizeConfigErrors(errors, tr({ 'field.invalid': 'Valore non valido' }))).toEqual({ '/o': 'Valore non valido' });
  });
});
