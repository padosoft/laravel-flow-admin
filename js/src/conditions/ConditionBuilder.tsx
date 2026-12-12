import { useContext, useEffect, useId, useMemo, useState, type JSX, type KeyboardEvent } from 'react';
import { LabelsProvider, useLabels } from '../labels/LabelsContext';
import type { StudioLabels } from '../labels/defaultLabels';
import { RefOptionsContext, RenderersContext } from '../schema/fieldContext';
import type { ConditionField, ConditionGroup, ConditionLeaf, ConditionOperator, FieldRenderer, JSONSchema, RefOption, ResolveRefOptions } from '../types';
import { addGroup, addLeaf, depthOf, isGroup, MAX_DEPTH, removeAt, updateAt } from './model';
import { operatorsFor, shapeOf } from './operators';

export interface ConditionBuilderProps {
  fields: ConditionField[];
  value: ConditionGroup;
  onChange(v: ConditionGroup): void;
  renderers?: Record<string, FieldRenderer>;
  readOnly?: boolean;
  labels?: Partial<StudioLabels>;
  /** Options of `ref` fields (search by `refType`); without it, ref values are typed as ids. */
  resolveRefOptions?: ResolveRefOptions;
}

interface Ctx {
  fields: ConditionField[];
  byKey: Map<string, ConditionField>;
  renderers: Record<string, FieldRenderer>;
  resolve: ResolveRefOptions | undefined;
  readOnly: boolean;
  root: ConditionGroup;
  emit(next: ConditionGroup): void;
}

const ungrouped = '';

function groupFields(fields: ConditionField[]): [string, ConditionField[]][] {
  const groups = new Map<string, ConditionField[]>();
  for (const f of fields) {
    const key = f.group ?? ungrouped;
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }

  return [...groups.entries()];
}

function FieldPicker({ fields, onPick, onClose }: { fields: ConditionField[]; onPick(f: ConditionField): void; onClose(): void }) {
  const t = useLabels();
  const id = useId();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const q = query.trim().toLocaleLowerCase();
  const visible = q === '' ? fields : fields.filter((f) => f.label.toLocaleLowerCase().includes(q) || (f.group ?? '').toLocaleLowerCase().includes(q));
  const grouped = groupFields(visible);
  const flat = grouped.flatMap(([, list]) => list);
  const current = Math.min(active, Math.max(flat.length - 1, 0));

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive(Math.min(current + 1, flat.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(Math.max(current - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const picked = flat[current];
      if (picked) onPick(picked);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div className="fs-cond-picker">
      <input
        className="fs-input"
        role="combobox"
        aria-expanded="true"
        aria-controls={`${id}-list`}
        aria-activedescendant={flat[current] ? `${id}-${flat[current].key}` : undefined}
        aria-label={t('conditions.searchField')}
        placeholder={t('conditions.searchField')}
        autoFocus
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
      />
      <div className="fs-cond-picker__list" role="listbox" id={`${id}-list`} aria-label={t('conditions.chooseField')}>
        {flat.length === 0 ? <p className="fs-hint">{t('conditions.noField')}</p> : null}
        {grouped.map(([group, list]) => (
          <div key={group} role="group" aria-label={group || undefined}>
            {group ? (
              <div className="fs-cond-picker__group" aria-hidden="true">
                {group}
              </div>
            ) : null}
            {list.map((f) => (
              <div
                key={f.key}
                id={`${id}-${f.key}`}
                role="option"
                aria-selected={flat[current]?.key === f.key}
                className="fs-cond-picker__option"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onPick(f)}
              >
                {f.label}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function schemaFor(field: ConditionField, op: ConditionOperator): JSONSchema {
  const item: JSONSchema = field.type === 'number' ? { type: 'number' } : { type: 'string' };

  return shapeOf(op) === 'list' ? { type: 'array', items: item, title: field.label } : { ...item, title: field.label };
}

function Scalar({ field, op, value, onChange, disabled, label }: { field: ConditionField; op: ConditionOperator; value: unknown; onChange(v: unknown): void; disabled: boolean; label: string }) {
  const t = useLabels();

  if (field.type === 'number' || op === 'within_days') {
    return (
      <span className="fs-cond-value">
        <input
          className="fs-input fs-input--num"
          type="number"
          aria-label={label}
          disabled={disabled}
          value={typeof value === 'number' ? value : ''}
          onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
        />
        {op === 'within_days' ? <span className="fs-unit">{t('conditions.days')}</span> : field.unit ? <span className="fs-unit">{field.unit}</span> : null}
      </span>
    );
  }

  if (field.type === 'date' || field.type === 'datetime' || field.type === 'time') {
    const type = field.type === 'datetime' ? 'datetime-local' : field.type;

    return <input className="fs-input" type={type} aria-label={label} disabled={disabled} value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)} />;
  }

  if (field.type === 'enum') {
    return (
      <select
        className="fs-input fs-select"
        aria-label={label}
        disabled={disabled}
        value={value === null || value === undefined ? '' : String(value)}
        onChange={(e) => onChange((field.options ?? []).find((o) => String(o.value) === e.target.value)?.value ?? null)}
      >
        <option value="">{t('field.choose')}</option>
        {(field.options ?? []).map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }

  return <input className="fs-input" type="text" aria-label={label} disabled={disabled} value={typeof value === 'string' || typeof value === 'number' ? String(value) : ''} onChange={(e) => onChange(e.target.value)} />;
}

/** Searchable multi-pick for `ref` fields: ids in the value, labels from the host's resolveRefOptions. */
function RefPicker({ field, value, onChange, disabled, label, resolve }: { field: ConditionField; value: unknown; onChange(v: unknown): void; disabled: boolean; label: string; resolve: ResolveRefOptions }) {
  const t = useLabels();
  const id = useId();
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<RefOption[]>([]);
  const [known, setKnown] = useState<Record<string, string>>({});
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const list = Array.isArray(value) ? (value as (string | number)[]) : [];
  const refType = field.refType ?? field.key;

  useEffect(() => {
    let live = true;
    void Promise.resolve(resolve(refType, query)).then((found) => {
      if (!live) return;
      setOptions(found);
      setKnown((k) => ({ ...k, ...Object.fromEntries(found.map((o) => [String(o.value), o.label])) }));
    });

    return () => {
      live = false;
    };
  }, [resolve, refType, query]);

  const choices = options.filter((o) => !list.some((v) => String(v) === String(o.value)));
  const current = Math.min(active, Math.max(choices.length - 1, 0));
  const pick = (o: RefOption) => {
    onChange([...list, o.value]);
    setQuery('');
    setActive(0);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive(Math.min(current + 1, choices.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(Math.max(current - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const picked = choices[current];
      if (picked) pick(picked);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <span className="fs-refpicker">
      {list.map((v) => {
        const text = known[String(v)] ?? String(v);

        return (
          <span key={String(v)} className="fs-chip" aria-pressed="true">
            {text}
            {disabled ? null : (
              <button type="button" className="fs-chip__remove" aria-label={t('conditions.refRemove', { label: text })} onClick={() => onChange(list.filter((x) => x !== v))}>
                <span aria-hidden="true">×</span>
              </button>
            )}
          </span>
        );
      })}
      {disabled ? null : (
        <span className="fs-cond-picker fs-refpicker__search">
          <input
            className="fs-input"
            role="combobox"
            aria-expanded={open}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            aria-activedescendant={open && choices[current] ? `${id}-${current}` : undefined}
            aria-label={label}
            placeholder={t('conditions.refSearch')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setActive(0);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
          />
          {open ? (
            <span className="fs-cond-picker__list" role="listbox" id={`${id}-list`} aria-label={label}>
              {choices.length === 0 ? <span className="fs-hint">{t('conditions.refNoResults')}</span> : null}
              {choices.map((o, i) => (
                <span
                  key={String(o.value)}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === current}
                  className="fs-cond-picker__option"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(o)}
                >
                  {o.label}
                  {o.description ? <span className="fs-hint"> · {o.description}</span> : null}
                </span>
              ))}
            </span>
          ) : null}
        </span>
      )}
    </span>
  );
}

function ValueControl({ field, leaf, onChange, ctx }: { field: ConditionField; leaf: ConditionLeaf; onChange(v: unknown): void; ctx: Ctx }) {
  const t = useLabels();
  const shape = shapeOf(leaf.operator);
  const label = `${field.label} – ${t('conditions.value')}`;

  if (shape === 'none') return null;

  const Host = field.renderer ? ctx.renderers[field.renderer] : undefined;
  if (Host) {
    return (
      <fieldset className="fs-cond-host" disabled={ctx.readOnly}>
        <Host value={leaf.value} onChange={onChange} schema={schemaFor(field, leaf.operator)} props={field.props} />
      </fieldset>
    );
  }

  if (shape === 'list') {
    const list = Array.isArray(leaf.value) ? leaf.value : [];

    if (field.options) {
      return (
        <span className="fs-chips" role="group" aria-label={label}>
          {field.options.map((o) => {
            const on = list.includes(o.value);

            return (
              <button
                key={String(o.value)}
                type="button"
                className="fs-chip"
                aria-pressed={on}
                disabled={ctx.readOnly}
                onClick={() => onChange(on ? list.filter((v) => v !== o.value) : [...list, o.value])}
              >
                {o.label}
              </button>
            );
          })}
        </span>
      );
    }

    if (field.type === 'ref' && ctx.resolve) {
      return <RefPicker field={field} value={leaf.value} onChange={onChange} disabled={ctx.readOnly} label={label} resolve={ctx.resolve} />;
    }

    // Reference field without a host control or resolver: comma-separated ids.
    return (
      <input
        className="fs-input"
        type="text"
        aria-label={label}
        disabled={ctx.readOnly}
        value={list.join(', ')}
        onChange={(e) => onChange(e.target.value.split(',').map((s) => s.trim()).filter((s) => s !== ''))}
      />
    );
  }

  if (shape === 'pair') {
    const pair = Array.isArray(leaf.value) && leaf.value.length === 2 ? leaf.value : [null, null];
    const set = (i: number) => (v: unknown) => onChange(i === 0 ? [v, pair[1]] : [pair[0], v]);

    return (
      <span className="fs-cond-value">
        <Scalar field={field} op="eq" value={pair[0]} onChange={set(0)} disabled={ctx.readOnly} label={`${label} 1`} />
        <span className="fs-cond-and">{t('conditions.betweenAnd')}</span>
        <Scalar field={field} op="eq" value={pair[1]} onChange={set(1)} disabled={ctx.readOnly} label={`${label} 2`} />
      </span>
    );
  }

  return <Scalar field={field} op={leaf.operator} value={leaf.value} onChange={onChange} disabled={ctx.readOnly} label={label} />;
}

function Leaf({ leaf, path, ctx }: { leaf: ConditionLeaf; path: number[]; ctx: Ctx }) {
  const t = useLabels();
  const field: ConditionField = ctx.byKey.get(leaf.field) ?? { key: leaf.field, label: leaf.field, type: 'string', operators: [leaf.operator] };
  const ops = operatorsFor(field);
  const operators = ops.includes(leaf.operator) ? ops : [leaf.operator, ...ops];

  return (
    <li className="fs-cond-leaf" data-testid="fs-cond-leaf">
      <select
        className="fs-input fs-select"
        aria-label={t('conditions.chooseField')}
        disabled={ctx.readOnly}
        value={leaf.field}
        onChange={(e) => ctx.emit(updateAt(ctx.root, path, { field: e.target.value }, ctx.fields))}
      >
        {ctx.byKey.has(leaf.field) ? null : <option value={leaf.field}>{leaf.field}</option>}
        {groupFields(ctx.fields).map(([group, list]) => {
          const opts = list.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ));

          return group ? (
            <optgroup key={group} label={group}>
              {opts}
            </optgroup>
          ) : (
            opts
          );
        })}
      </select>
      <select
        className="fs-input fs-select"
        aria-label={t('conditions.operator')}
        disabled={ctx.readOnly}
        value={leaf.operator}
        onChange={(e) => ctx.emit(updateAt(ctx.root, path, { operator: e.target.value as ConditionOperator }, ctx.fields))}
      >
        {operators.map((op) => (
          <option key={op} value={op}>
            {t(`conditions.op.${op}`)}
          </option>
        ))}
      </select>
      <ValueControl field={field} leaf={leaf} ctx={ctx} onChange={(v) => ctx.emit(updateAt(ctx.root, path, { value: v }, ctx.fields))} />
      {ctx.readOnly ? null : (
        <button type="button" className="fs-btn fs-btn--ghost" aria-label={t('conditions.remove')} title={t('conditions.remove')} onClick={() => ctx.emit(removeAt(ctx.root, path))}>
          ×
        </button>
      )}
    </li>
  );
}

function Group({ group, path, depth, ctx }: { group: ConditionGroup; path: number[]; depth: number; ctx: Ctx }) {
  const t = useLabels();
  const [picking, setPicking] = useState(false);
  const canNest = depth < MAX_DEPTH;

  return (
    <div className={`fs-cond-group fs-cond-group--${group.op}`} role="group" aria-label={t(group.op === 'and' ? 'conditions.groupAnd' : 'conditions.groupOr')} data-depth={depth}>
      <div className="fs-cond-group__head">
        <span className="fs-seg" role="radiogroup" aria-label={t('conditions.label')}>
          {(['and', 'or'] as const).map((op) => (
            <button
              key={op}
              type="button"
              className="fs-seg__btn"
              aria-pressed={group.op === op}
              disabled={ctx.readOnly}
              onClick={() => group.op !== op && ctx.emit(updateAt(ctx.root, path, { op }))}
            >
              {t(op === 'and' ? 'conditions.and' : 'conditions.or')}
            </button>
          ))}
        </span>
        {path.length > 0 && !ctx.readOnly ? (
          <button type="button" className="fs-btn fs-btn--ghost" aria-label={t('conditions.remove')} title={t('conditions.remove')} onClick={() => ctx.emit(removeAt(ctx.root, path))}>
            ×
          </button>
        ) : null}
      </div>
      {group.items.length === 0 ? <p className="fs-hint">{t('conditions.empty')}</p> : null}
      <ul className="fs-cond-items">
        {group.items.map((item, i) =>
          isGroup(item) ? (
            <li key={i}>
              <Group group={item} path={[...path, i]} depth={depth + 1} ctx={ctx} />
            </li>
          ) : (
            <Leaf key={i} leaf={item} path={[...path, i]} ctx={ctx} />
          ),
        )}
      </ul>
      {ctx.readOnly ? null : (
        <div className="fs-cond-group__foot">
          {picking ? (
            <FieldPicker
              fields={ctx.fields}
              onClose={() => setPicking(false)}
              onPick={(f) => {
                setPicking(false);
                ctx.emit(addLeaf(ctx.root, path, f));
              }}
            />
          ) : (
            <button type="button" className="fs-btn" onClick={() => setPicking(true)}>
              {t('conditions.addCondition')}
            </button>
          )}
          <button
            type="button"
            className="fs-btn"
            disabled={!canNest}
            title={canNest ? undefined : t('conditions.maxDepth')}
            onClick={() => ctx.emit(addGroup(ctx.root, path))}
          >
            {t('conditions.addGroup')}
          </button>
        </div>
      )}
    </div>
  );
}

function TooDeep({ value, fields }: { value: ConditionGroup; fields: Map<string, ConditionField> }) {
  const t = useLabels();
  const render = (g: ConditionGroup): JSX.Element => (
    <ul className="fs-cond-items" aria-label={t(g.op === 'and' ? 'conditions.groupAnd' : 'conditions.groupOr')}>
      {g.items.map((item, i) => (
        <li key={i}>
          {isGroup(item) ? (
            <>
              <b>{t(item.op === 'and' ? 'conditions.and' : 'conditions.or')}</b>
              {render(item)}
            </>
          ) : (
            <span>
              {fields.get(item.field)?.label ?? item.field} {t(`conditions.op.${item.operator}`)} {item.value === null ? '' : JSON.stringify(item.value)}
            </span>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="fs-cond fs-cond--readonly">
      <p className="fs-note fs-note--warn" role="status">
        {t('conditions.tooDeep')}
      </p>
      {render(value)}
    </div>
  );
}

function Builder({ fields, value, onChange, renderers, readOnly = false, resolveRefOptions }: Omit<ConditionBuilderProps, 'labels'>) {
  const inherited = useContext(RenderersContext);
  const inheritedResolve = useContext(RefOptionsContext);
  const byKey = useMemo(() => new Map(fields.map((f) => [f.key, f])), [fields]);
  const merged = useMemo(() => ({ ...inherited, ...renderers }), [inherited, renderers]);

  if (depthOf(value) > MAX_DEPTH) return <TooDeep value={value} fields={byKey} />;

  const ctx: Ctx = { fields, byKey, renderers: merged, resolve: resolveRefOptions ?? inheritedResolve, readOnly, root: value, emit: onChange };

  return (
    <div className="fs-cond">
      <Group group={value} path={[]} depth={1} ctx={ctx} />
    </div>
  );
}

/**
 * Nested AND/OR condition editor (max depth 3). Values are always ids or raw
 * values, never labels; reference fields use the host renderer they name.
 */
export function ConditionBuilder({ labels, ...rest }: ConditionBuilderProps): JSX.Element {
  return (
    <LabelsProvider labels={labels}>
      <div className="fs-root fs-root--inline">
        <Builder {...rest} />
      </div>
    </LabelsProvider>
  );
}
