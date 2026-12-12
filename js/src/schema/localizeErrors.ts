import type { Translate } from '../labels/LabelsContext';
import type { StudioLabelKey } from '../labels/defaultLabels';
import { defaultLabels } from '../labels/defaultLabels';
import type { ConfigError } from './validateConfig';

const display = (v: unknown): string | number => {
  if (typeof v === 'number' || typeof v === 'string') return v;
  if (Array.isArray(v)) return v.map((x) => display(x)).join(', ');

  return JSON.stringify(v) ?? '';
};

/**
 * Pointer → message in the host language: each violation is looked up as
 * `validation.<keyword>` in `labels` with its params as placeholders; a keyword
 * without a label falls back to `field.invalid`. The first violation per field wins.
 */
export function localizeConfigErrors(errors: ConfigError[], t: Translate): Record<string, string> {
  const out: Record<string, string> = {};

  for (const e of errors) {
    if (out[e.pointer] !== undefined) continue;
    const key = `validation.${e.keyword}`;
    const vars = Object.fromEntries(Object.entries(e.params).map(([k, v]) => [k, display(v)]));
    out[e.pointer] = key in defaultLabels ? t(key as StudioLabelKey, vars) : t('field.invalid');
  }

  return out;
}
