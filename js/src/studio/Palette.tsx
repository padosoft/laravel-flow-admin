import { useMemo, useState, type DragEvent } from 'react';
import { useLabels } from '../labels/LabelsContext';
import type { NodeCategory, NodeTypeSchema } from '../types';
import { Icon } from './Icon';

export const CATEGORY_ORDER: NodeCategory[] = ['trigger', 'condition', 'ai', 'action', 'flow'];
export const DRAG_MIME = 'application/x-flow-studio-type';

const fold = (s: string): string => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();

/** Node palette: grouped by category, searchable, items added by click/Enter or dragged onto the canvas. */
export function Palette({ catalog, onAdd }: { catalog: NodeTypeSchema[]; onAdd(type: string): void }) {
  const t = useLabels();
  const [query, setQuery] = useState('');
  const q = fold(query.trim());

  const groups = useMemo(() => {
    const visible = q === '' ? catalog : catalog.filter((s) => fold(s.label).includes(q) || fold(s.description).includes(q));

    return CATEGORY_ORDER.map((cat) => [cat, visible.filter((s) => s.category === cat)] as const).filter(([, list]) => list.length > 0);
  }, [catalog, q]);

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
      {groups.map(([cat, list]) => (
        <div key={cat} role="group" aria-label={t(`category.${cat}`)} className="fs-palette__group">
          <h3 className="fs-palette__title">
            <span className={`fs-dot fs-dot--${cat}`} aria-hidden="true" />
            {t(`category.${cat}`)}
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
              {s.label}
            </button>
          ))}
        </div>
      ))}
    </aside>
  );
}
