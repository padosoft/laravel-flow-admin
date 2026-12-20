import { useMemo, useState, type DragEvent } from 'react';
import { useLabels } from '../labels/LabelsContext';
import type { StudioLabelKey } from '../labels/defaultLabels';
import type { NodeCategory, NodeTypeSchema, PaletteGroup } from '../types';
import { Icon } from './Icon';

export const CATEGORY_ORDER: NodeCategory[] = ['trigger', 'condition', 'ai', 'action', 'flow'];
export const DRAG_MIME = 'application/x-flow-studio-type';

const fold = (s: string): string => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();

const isCategory = (id: string): id is NodeCategory => (CATEGORY_ORDER as string[]).includes(id);

interface Section {
  id: string;
  label: string;
  dot: NodeCategory;
  list: NodeTypeSchema[];
}

/** Text of an entry badge: `'new'` is translated, anything else is shown as it is. */
export function badgeText(badge: string, t: (k: StudioLabelKey) => string): string {
  return badge === 'new' ? t('badge.new') : badge;
}

/**
 * Node palette: searchable, items added by click/Enter or dragged onto the canvas. Sections are the
 * host's `groups` in their order (entries matched by `group`), then the categories in fixed order
 * for every other entry; a group whose id is a category also takes that category's entries.
 */
export function Palette({ catalog, onAdd, groups: defs }: { catalog: NodeTypeSchema[]; onAdd(type: string): void; groups?: PaletteGroup[] | undefined }) {
  const t = useLabels();
  const [query, setQuery] = useState('');
  const q = fold(query.trim());

  const groups = useMemo<Section[]>(() => {
    const visible = q === '' ? catalog : catalog.filter((s) => fold(s.label).includes(q) || fold(s.description).includes(q));
    const listed = new Map((defs ?? []).map((g) => [g.id, g]));
    const sectionOf = (s: NodeTypeSchema): string => (s.group !== undefined && listed.has(s.group) ? s.group : s.category);
    const order = [...listed.keys(), ...CATEGORY_ORDER.filter((c) => !listed.has(c))];

    return order
      .map((id) => {
        const list = visible.filter((s) => sectionOf(s) === id);
        const def = listed.get(id);
        const dot = def?.category ?? (isCategory(id) ? id : (list[0]?.category ?? 'flow'));

        return { id, label: def ? def.label : t(`category.${id as NodeCategory}`), dot, list };
      })
      .filter((g) => g.list.length > 0);
  }, [catalog, q, defs, t]);

  const onDragStart = (e: DragEvent<HTMLButtonElement>, s: NodeTypeSchema) => {
    if (s.disabledReason) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData(DRAG_MIME, s.type);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <aside className="fs-palette" aria-label={t('palette.title')}>
      <input className="fs-input fs-palette__search" type="search" aria-label={t('palette.search')} placeholder={t('palette.search')} value={query} onChange={(e) => setQuery(e.target.value)} />
      {groups.length === 0 ? <p className="fs-hint">{t('palette.empty')}</p> : null}
      {groups.map(({ id, label, dot, list }) => (
        <div key={id} role="group" aria-label={label} className="fs-palette__group" data-fs-group={id}>
          <h3 className="fs-palette__title">
            <span className={`fs-dot fs-dot--${dot}`} aria-hidden="true" />
            {label}
          </h3>
          {list.map((s) => (
            <button
              key={s.type}
              type="button"
              className={`fs-palette__item${s.disabledReason ? ' fs-palette__item--disabled' : ''}`}
              data-fs-type={s.type}
              aria-disabled={s.disabledReason ? true : undefined}
              title={s.disabledReason ?? s.description}
              draggable={!s.disabledReason}
              onDragStart={(e) => onDragStart(e, s)}
              onClick={() => !s.disabledReason && onAdd(s.type)}
            >
              <span className={`fs-palette__icon fs-cat-bg--${s.category}`} aria-hidden="true">
                <Icon name={s.disabledReason ? 'lock' : s.icon} category={s.category} />
              </span>
              <span className="fs-palette__label">{s.label}</span>
              {s.badge ? ' ' : null}
              {s.badge ? (
                <span className="fs-entry-badge" data-fs-badge={s.badge}>
                  {badgeText(s.badge, t)}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      ))}
    </aside>
  );
}
