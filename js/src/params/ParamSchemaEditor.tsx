import { useEffect, useId, useMemo, useRef, useState, type JSX, type KeyboardEvent } from 'react';
import { LabelsProvider, useLabels, type Translate } from '../labels/LabelsContext';
import type { StudioLabelKey, StudioLabels } from '../labels/defaultLabels';
import type { ParamField, ParamTypeOption } from '../types';
import {
  DEFAULT_MAX_PARAM_FIELDS,
  PARAM_KEY_MAX_LENGTH,
  defaultParamTypes,
  paramKeyFrom,
  sanitizeParamKey,
  validateParamFields,
  type ParamFieldError,
} from './paramSchema';

export interface ParamSchemaEditorProps {
  /** The fields, in order. */
  value: ParamField[];
  onChange(fields: ParamField[]): void;
  /** Field types offered, with the host's labels (default: text, number, yes/no, choice, list, date). */
  types?: readonly ParamTypeOption[];
  /** Most fields allowed (default 12). */
  maxFields?: number;
  /**
   * `parameters` (default): label, generated technical name, required, default value, note.
   * `output`: name typed directly, required and description (e.g. the data an AI step returns).
   */
  variant?: 'parameters' | 'output';
  readOnly?: boolean;
  /** Visible strings (merged over the outer provider or the English defaults). */
  labels?: Partial<StudioLabels>;
  /** Accessible name of the whole editor (default label `paramSchema.label`). */
  'aria-label'?: string;
  id?: string;
  'aria-describedby'?: string;
  className?: string;
}

type DefaultInput = 'text' | 'number' | 'boolean' | 'select' | 'none';

function defaultInputOf(type: ParamTypeOption | undefined): DefaultInput {
  if (!type) return 'none';
  if (type.defaultInput) return type.defaultInput;
  const t = Array.isArray(type.schema?.type) ? type.schema.type.find((x) => x !== 'null') : (type.schema?.type ?? 'string');
  if (type.hasOptions) return t === 'array' ? 'none' : 'select';
  if (t === 'number' || t === 'integer') return 'number';
  if (t === 'boolean') return 'boolean';
  if (t === 'string') return 'text';

  return 'none';
}

/** How a field is named in buttons and announcements: its label, or its name in the output variant. */
const nameOf = (f: ParamField, t: Translate, output = false): string => (output ? f.key : f.label.trim() || f.key) || t('paramSchema.untitled');

function errorText(e: ParamFieldError, t: Translate, max: number, count: number): string {
  return t(`paramSchema.error.${e.code}` as StudioLabelKey, { max: e.code === 'keyTooLong' ? PARAM_KEY_MAX_LENGTH : max, extra: count - max });
}

/**
 * Editor of a list of typed fields (procedure parameters, the data an AI step returns…):
 * add, remove, reorder, type, label with a generated technical name, required, default value,
 * note and options. Fully controlled; turn the list into JSON Schema with `toJsonSchema`.
 */
export function ParamSchemaEditor({ labels, ...props }: ParamSchemaEditorProps): JSX.Element {
  return labels ? (
    <LabelsProvider labels={labels}>
      <Editor {...props} />
    </LabelsProvider>
  ) : (
    <Editor {...props} />
  );
}

function Editor({
  value,
  onChange,
  types: typesProp,
  maxFields = DEFAULT_MAX_PARAM_FIELDS,
  variant = 'parameters',
  readOnly = false,
  'aria-label': ariaLabel,
  id,
  'aria-describedby': describedBy,
  className,
}: Omit<ParamSchemaEditorProps, 'labels'>) {
  const t = useLabels();
  const base = useId();
  const output = variant === 'output';
  const types = useMemo<readonly ParamTypeOption[]>(
    () => typesProp ?? defaultParamTypes.map((d) => ({ ...d, label: t(`paramSchema.type.${d.value}` as StudioLabelKey) })),
    [typesProp, t],
  );
  const errors = useMemo(() => validateParamFields(value, { types, maxFields, variant }), [value, types, maxFields, variant]);
  const [announce, setAnnounce] = useState('');
  const focusAfter = useRef<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  // Keeps the keyboard focus on the control that moved or on the next sensible one.
  useEffect(() => {
    if (focusAfter.current === null) return;
    const el = root.current?.querySelector<HTMLElement>(focusAfter.current);
    focusAfter.current = null;
    el?.focus();
  });

  const update = (index: number, patch: Partial<ParamField>) => onChange(value.map((f, i) => (i === index ? { ...f, ...patch } : f)));

  const setLabel = (index: number, label: string) => {
    const f = value[index]!;
    const others = value.filter((_, i) => i !== index).map((o) => o.key);
    // The technical name follows the label until the user changes it.
    const follows = f.key === '' || f.key === paramKeyFrom(f.label, others);
    update(index, follows ? { label, key: paramKeyFrom(label, others) } : { label });
  };

  const setType = (index: number, type: string) => {
    const next = types.find((x) => x.value === type);
    // A default of another type would no longer fit: it is dropped.
    onChange(value.map((f, i) => (i === index ? withoutDefault({ ...f, type, ...(next?.hasOptions ? { options: f.options ?? [] } : {}) }) : f)));
  };

  const add = () => {
    if (value.length >= maxFields) return;
    const type = types[0]?.value ?? 'text';
    const field: ParamField = { key: '', type, label: '' };
    focusAfter.current = `[data-fs-param-row="${value.length}"] [data-fs-param-first]`;
    onChange([...value, field]);
  };

  const remove = (index: number) => {
    const name = nameOf(value[index]!, t, output);
    focusAfter.current = value.length > 1 ? `[data-fs-param-row="${Math.min(index, value.length - 2)}"] [data-fs-param-first]` : '[data-fs-param-add]';
    setAnnounce(t('paramSchema.removed', { name }));
    onChange(value.filter((_, i) => i !== index));
  };

  const move = (index: number, delta: -1 | 1) => {
    const to = index + delta;
    if (to < 0 || to >= value.length) return;
    const next = [...value];
    [next[index], next[to]] = [next[to]!, next[index]!];
    const edgeReached = (delta === -1 && to === 0) || (delta === 1 && to === value.length - 1);
    focusAfter.current = `[data-fs-param-row="${to}"] [data-fs-param-move="${edgeReached ? (delta === -1 ? 'down' : 'up') : delta === -1 ? 'up' : 'down'}"]`;
    setAnnounce(t('paramSchema.moved', { name: nameOf(value[index]!, t, output), index: to + 1 }));
    onChange(next);
  };

  const listErrors = errors.filter((e) => e.index === null);

  return (
    <div
      ref={root}
      id={id}
      role="group"
      aria-label={ariaLabel ?? t('paramSchema.label')}
      aria-describedby={describedBy}
      className={['fs-root', 'fs-root--inline', 'fs-params', output ? 'fs-params--output' : null, className].filter(Boolean).join(' ')}
      data-fs-params={variant}
    >
      {value.length === 0 ? <p className="fs-hint fs-params__empty">{t('paramSchema.empty')}</p> : null}
      <ol className="fs-params__list">
        {value.map((f, index) => (
          <Row
            key={index}
            index={index}
            field={f}
            count={value.length}
            types={types}
            output={output}
            readOnly={readOnly}
            errors={errors.filter((e) => e.index === index)}
            idBase={`${base}-${index}`}
            maxFields={maxFields}
            onLabel={(label) => setLabel(index, label)}
            onPatch={(patch) => update(index, patch)}
            onType={(type) => setType(index, type)}
            onMove={(delta) => move(index, delta)}
            onRemove={() => remove(index)}
          />
        ))}
      </ol>
      {listErrors.map((e) => (
        <p key={e.code} className="fs-error" role="alert">
          {errorText(e, t, maxFields, value.length)}
        </p>
      ))}
      <div className="fs-params__footer">
        {readOnly ? null : (
          <button type="button" className="fs-btn" data-fs-param-add onClick={add} disabled={value.length >= maxFields} aria-describedby={`${base}-count`}>
            <span aria-hidden="true">+</span> {t('paramSchema.add')}
          </button>
        )}
        <span className="fs-hint" id={`${base}-count`}>
          {value.length >= maxFields && !readOnly ? t('paramSchema.max', { max: maxFields }) : t('paramSchema.count', { count: value.length, max: maxFields })}
        </span>
      </div>
      <p className="fs-sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}

function withoutDefault(f: ParamField): ParamField {
  const copy = { ...f };
  delete copy.default;

  return copy;
}

function Row({
  index,
  field: f,
  count,
  types,
  output,
  readOnly,
  errors,
  idBase,
  maxFields,
  onLabel,
  onPatch,
  onType,
  onMove,
  onRemove,
}: {
  index: number;
  field: ParamField;
  count: number;
  types: readonly ParamTypeOption[];
  output: boolean;
  readOnly: boolean;
  errors: ParamFieldError[];
  idBase: string;
  maxFields: number;
  onLabel(label: string): void;
  onPatch(patch: Partial<ParamField>): void;
  onType(type: string): void;
  onMove(delta: -1 | 1): void;
  onRemove(): void;
}) {
  const t = useLabels();
  const type = types.find((x) => x.value === f.type);
  const name = nameOf(f, t, output);
  const errorOf = (field: ParamFieldError['field']) => errors.find((e) => e.field === field);
  const keyError = errorOf('key');
  const labelError = errorOf('label');
  const typeError = errorOf('type');
  const optionsError = errorOf('options');
  const msg = (e: ParamFieldError | undefined) => (e ? errorText(e, t, maxFields, count) : null);
  const input = defaultInputOf(type);
  const ids = { type: `${idBase}-type`, label: `${idBase}-label`, key: `${idBase}-key`, note: `${idBase}-note`, def: `${idBase}-default`, req: `${idBase}-required` };

  return (
    <li className={`fs-params__row${errors.length > 0 ? ' fs-params__row--invalid' : ''}`} data-fs-param-row={index} data-fs-param-key={f.key}>
      <fieldset className="fs-params__fieldset" disabled={readOnly}>
        <legend className="fs-sr-only">{t('paramSchema.field', { index: index + 1, name })}</legend>
        <div className="fs-params__head">
          <span className="fs-params__index" aria-hidden="true">
            {index + 1}
          </span>
          {output ? (
            <div className="fs-params__cell fs-params__cell--grow">
              <label className="fs-params__label" htmlFor={ids.key}>
                {t('paramSchema.name')}
              </label>
              <input
                id={ids.key}
                className="fs-input fs-mono"
                data-fs-param-first
                value={f.key}
                maxLength={PARAM_KEY_MAX_LENGTH}
                spellCheck={false}
                autoComplete="off"
                aria-invalid={keyError ? true : undefined}
                aria-describedby={keyError ? `${ids.key}-error` : undefined}
                onChange={(e) => onPatch({ key: sanitizeParamKey(e.target.value) })}
              />
              {keyError ? (
                <p className="fs-error" id={`${ids.key}-error`}>
                  {msg(keyError)}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="fs-params__cell fs-params__cell--grow">
              <label className="fs-params__label" htmlFor={ids.label}>
                {t('paramSchema.fieldLabel')}
              </label>
              <input
                id={ids.label}
                className="fs-input"
                data-fs-param-first
                value={f.label}
                autoComplete="off"
                aria-invalid={labelError ? true : undefined}
                aria-describedby={labelError ? `${ids.label}-error` : undefined}
                onChange={(e) => onLabel(e.target.value)}
              />
              {labelError ? (
                <p className="fs-error" id={`${ids.label}-error`}>
                  {msg(labelError)}
                </p>
              ) : null}
            </div>
          )}
          {readOnly ? null : (
            <div className="fs-params__actions">
              <button type="button" className="fs-btn fs-btn--ghost fs-params__icon-btn" data-fs-param-move="up" aria-label={t('paramSchema.moveUp', { name })} title={t('paramSchema.moveUp', { name })} disabled={index === 0} onClick={() => onMove(-1)}>
                <span aria-hidden="true">↑</span>
              </button>
              <button
                type="button"
                className="fs-btn fs-btn--ghost fs-params__icon-btn"
                data-fs-param-move="down"
                aria-label={t('paramSchema.moveDown', { name })}
                title={t('paramSchema.moveDown', { name })}
                disabled={index === count - 1}
                onClick={() => onMove(1)}
              >
                <span aria-hidden="true">↓</span>
              </button>
              <button type="button" className="fs-btn fs-btn--ghost fs-btn--danger fs-params__icon-btn" data-fs-param-remove aria-label={t('paramSchema.remove', { name })} title={t('paramSchema.remove', { name })} onClick={onRemove}>
                <span aria-hidden="true">×</span>
              </button>
            </div>
          )}
        </div>

        <div className="fs-params__grid">
          <div className="fs-params__cell fs-params__cell--type">
            <label className="fs-params__label" htmlFor={ids.type}>
              {t('paramSchema.type')}
            </label>
            <select
              id={ids.type}
              className="fs-input fs-select"
              value={type ? f.type : ''}
              aria-invalid={typeError ? true : undefined}
              aria-describedby={typeError ? `${ids.type}-error` : undefined}
              onChange={(e) => onType(e.target.value)}
            >
              {type ? null : <option value="">{t('field.choose')}</option>}
              {types.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            {typeError ? (
              <p className="fs-error" id={`${ids.type}-error`}>
                {msg(typeError)}
              </p>
            ) : null}
          </div>
          {output ? null : (
            <div className="fs-params__cell">
              <label className="fs-params__label" htmlFor={ids.key}>
                {t('paramSchema.key')}
              </label>
              <input
                id={ids.key}
                className="fs-input fs-mono"
                value={f.key}
                maxLength={PARAM_KEY_MAX_LENGTH}
                spellCheck={false}
                autoComplete="off"
                aria-invalid={keyError ? true : undefined}
                aria-describedby={`${ids.key}-hint${keyError ? ` ${ids.key}-error` : ''}`}
                onChange={(e) => onPatch({ key: sanitizeParamKey(e.target.value) })}
              />
              <p className="fs-hint" id={`${ids.key}-hint`}>
                {t('paramSchema.keyHint')}
              </p>
              {keyError ? (
                <p className="fs-error" id={`${ids.key}-error`}>
                  {msg(keyError)}
                </p>
              ) : null}
            </div>
          )}
          <div className="fs-params__cell fs-params__cell--grow">
            <label className="fs-params__label" htmlFor={ids.note}>
              {output ? t('paramSchema.description') : t('paramSchema.note')}
            </label>
            <input id={ids.note} className="fs-input" value={f.note ?? ''} autoComplete="off" onChange={(e) => onPatch({ note: e.target.value === '' ? undefined : e.target.value })} />
          </div>
          <div className="fs-params__cell fs-params__cell--check">
            <input id={ids.req} className="fs-checkbox" type="checkbox" checked={f.required === true} onChange={(e) => onPatch({ required: e.target.checked || undefined })} />
            <label className="fs-params__label" htmlFor={ids.req}>
              {t('paramSchema.required')}
            </label>
          </div>
          {!output && input !== 'none' ? <DefaultValue id={ids.def} input={input} field={f} onChange={(v) => onPatch({ default: v })} /> : null}
        </div>

        {type?.hasOptions ? <Options field={f} idBase={idBase} error={msg(optionsError)} readOnly={readOnly} onChange={(options) => onPatch({ options })} /> : null}
      </fieldset>
    </li>
  );
}

function DefaultValue({ id, input, field: f, onChange }: { id: string; input: DefaultInput; field: ParamField; onChange(v: unknown): void }) {
  const t = useLabels();
  const label = (
    <label className="fs-params__label" htmlFor={id}>
      {t('paramSchema.default')}
    </label>
  );

  if (input === 'boolean') {
    return (
      <div className="fs-params__cell">
        {label}
        <select id={id} className="fs-input fs-select" value={f.default === true ? 'true' : f.default === false ? 'false' : ''} onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value === 'true')}>
          <option value="">{t('paramSchema.noDefault')}</option>
          <option value="true">{t('paramSchema.yes')}</option>
          <option value="false">{t('paramSchema.no')}</option>
        </select>
      </div>
    );
  }
  if (input === 'select') {
    return (
      <div className="fs-params__cell">
        {label}
        <select id={id} className="fs-input fs-select" value={typeof f.default === 'string' ? f.default : ''} onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)}>
          <option value="">{t('paramSchema.noDefault')}</option>
          {(f.options ?? [])
            .filter((o) => o.value.trim() !== '')
            .map((o) => (
              <option key={o.value} value={o.value}>
                {o.label || o.value}
              </option>
            ))}
        </select>
      </div>
    );
  }
  if (input === 'number') {
    return (
      <div className="fs-params__cell">
        {label}
        <input id={id} className="fs-input fs-input--num" type="number" step="any" value={typeof f.default === 'number' ? f.default : ''} onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))} />
      </div>
    );
  }

  return (
    <div className="fs-params__cell">
      {label}
      <input id={id} className="fs-input" value={typeof f.default === 'string' ? f.default : ''} autoComplete="off" onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)} />
    </div>
  );
}

function Options({ field: f, idBase, error, readOnly, onChange }: { field: ParamField; idBase: string; error: string | null; readOnly: boolean; onChange(options: NonNullable<ParamField['options']>): void }) {
  const t = useLabels();
  const [draft, setDraft] = useState('');
  const options = f.options ?? [];
  const inputId = `${idBase}-option`;

  const commit = () => {
    const text = draft.trim();
    if (text === '') return;
    if (!options.some((o) => o.value === text)) onChange([...options, { value: text, label: text }]);
    setDraft('');
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    }
  };

  return (
    <div className="fs-params__options" role="group" aria-label={t('paramSchema.options')} aria-describedby={error ? `${idBase}-options-error` : undefined}>
      <span className="fs-params__label" aria-hidden="true">
        {t('paramSchema.options')}
      </span>
      {options.length > 0 ? (
        <ul className="fs-chips fs-params__chips">
          {options.map((o, i) => (
            <li key={`${o.value}-${i}`} className="fs-chip fs-params__chip">
              {o.label || o.value}
              {readOnly ? null : (
                <button type="button" className="fs-chip__remove" aria-label={t('paramSchema.optionRemove', { label: o.label || o.value })} onClick={() => onChange(options.filter((_, k) => k !== i))}>
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {readOnly ? null : (
        <div className="fs-params__option-add">
          <label className="fs-sr-only" htmlFor={inputId}>
            {t('paramSchema.optionNew')}
          </label>
          <input id={inputId} className="fs-input" placeholder={t('paramSchema.optionNew')} value={draft} autoComplete="off" onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey} />
          <button type="button" className="fs-btn" onClick={commit} disabled={draft.trim() === ''}>
            {t('paramSchema.optionAdd')}
          </button>
        </div>
      )}
      {error ? (
        <p className="fs-error" id={`${idBase}-options-error`}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
