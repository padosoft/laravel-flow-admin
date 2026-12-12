import { useLabels } from '../labels/LabelsContext';
import { Icon } from './Icon';

export function Toolbar({ readOnly, canUndo, canRedo, orientation, onUndo, onRedo, onLayout }: {
  readOnly: boolean;
  canUndo: boolean;
  canRedo: boolean;
  orientation: 'LR' | 'TB';
  onUndo(): void;
  onRedo(): void;
  onLayout(): void;
}) {
  const t = useLabels();

  return (
    <div className="fs-toolbar" role="toolbar" aria-label={t('toolbar.label')}>
      {readOnly ? (
        <span className="fs-badge">{t('readOnly.badge')}</span>
      ) : (
        <>
          <button type="button" className="fs-btn" onClick={onUndo} disabled={!canUndo} title={`${t('toolbar.undo')} (⌘Z)`}>
            <Icon name="undo" />
            {t('toolbar.undo')}
          </button>
          <button type="button" className="fs-btn" onClick={onRedo} disabled={!canRedo} title={`${t('toolbar.redo')} (⇧⌘Z)`}>
            <Icon name="redo" />
            {t('toolbar.redo')}
          </button>
          <button type="button" className="fs-btn" onClick={onLayout}>
            <Icon name="grid" />
            {t('toolbar.layout')}
          </button>
        </>
      )}
      <span className="fs-toolbar__orientation fs-hint">{t(`toolbar.orientation.${orientation}`)}</span>
    </div>
  );
}
