import { useState } from 'react';
import { useLabels } from '../labels/LabelsContext';
import { SchemaForm } from '../schema/SchemaForm';
import { localizeConfigErrors } from '../schema/localizeErrors';
import { validateConfigDetailed } from '../schema/validateConfig';
import type { FieldRenderer, GraphNodeV2, GraphV2, NodeTypeSchema } from '../types';
import { Icon } from './Icon';

export function Inspector({ node, graph, catalog, renderers, readOnly, onConfig, onDelete }: {
  node: GraphNodeV2 | null;
  graph: GraphV2;
  catalog: Map<string, NodeTypeSchema>;
  renderers: Record<string, FieldRenderer>;
  readOnly: boolean;
  onConfig(id: string, config: Record<string, unknown>): void;
  onDelete(id: string): void;
}) {
  const t = useLabels();
  const [tab, setTab] = useState<'settings' | 'outputs'>('settings');

  if (!node) {
    return (
      <aside className="fs-inspector" aria-label={t('inspector.label')}>
        <p className="fs-inspector__empty">{t('inspector.empty')}</p>
      </aside>
    );
  }

  const schema = catalog.get(node.type) ?? null;
  const labelOf = (id: string) => {
    const target = graph.nodes.find((n) => n.id === id);

    return target ? (catalog.get(target.type)?.label ?? target.type) : id;
  };

  return (
    <aside className="fs-inspector" aria-label={t('inspector.label')}>
      <div className="fs-inspector__head">
        <span className={`fs-inspector__icon fs-cat-bg--${schema?.category ?? 'flow'}`} aria-hidden="true">
          <Icon name={schema?.icon ?? 'lock'} category={schema?.category} />
        </span>
        <div className="fs-grow">
          <div className="fs-inspector__title">{schema?.label ?? node.type}</div>
          <div className="fs-hint">{schema ? t(`node.category.${schema.category}`) : t('node.unknown')}</div>
        </div>
        {readOnly ? null : (
          <button type="button" className="fs-btn fs-btn--ghost fs-btn--danger" onClick={() => onDelete(node.id)}>
            {t('inspector.delete')}
          </button>
        )}
      </div>
      {schema ? (
        <>
          <div className="fs-tabs" role="tablist">
            {(['settings', 'outputs'] as const).map((k) => (
              <button key={k} type="button" role="tab" className="fs-tab" aria-selected={tab === k} onClick={() => setTab(k)}>
                {t(k === 'settings' ? 'inspector.tab.settings' : 'inspector.tab.outputs')}
              </button>
            ))}
          </div>
          <div className="fs-inspector__body" role="tabpanel">
            {tab === 'settings' ? (
              <SchemaForm
                key={node.id}
                schema={schema.configSchema}
                uiSchema={schema.uiSchema}
                value={node.config}
                renderers={renderers}
                readOnly={readOnly}
                errors={localizeConfigErrors(validateConfigDetailed(schema.configSchema, node.config), t)}
                onChange={(config) => onConfig(node.id, config)}
              />
            ) : schema.outputs.length === 0 ? (
              <p className="fs-hint">{t('inspector.noOutputs')}</p>
            ) : (
              <ul className="fs-outputs">
                {schema.outputs.map((o) => {
                  const wire = graph.connections.find((c) => c.sourceNodeId === node.id && c.sourcePortKey === o.id);

                  return (
                    <li key={o.id} className="fs-outputs__row">
                      <span className={`fs-dot fs-dot--port-${o.id}`} aria-hidden="true" />
                      {wire ? (
                        <span>{t('inspector.outputTarget', { output: o.label, target: labelOf(wire.targetNodeId) })}</span>
                      ) : (
                        <>
                          <b>{o.label}</b>
                          <span className="fs-muted">{t('inspector.outputUnconnected')}</span>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      ) : (
        <div className="fs-inspector__body">
          <p className="fs-note fs-note--warn">{t('inspector.unknownType', { type: node.type })}</p>
          <p className="fs-hint">{t('inspector.unknownHelp')}</p>
        </div>
      )}
    </aside>
  );
}
