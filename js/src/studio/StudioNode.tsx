import { Handle, Position, type NodeProps } from '@xyflow/react';
import { memo, useContext } from 'react';
import type { StudioFlowNode } from '../graph/flowAdapter';
import type { JSONSchema } from '../types';
import { useLabels } from '../labels/LabelsContext';
import { validateConfig } from '../schema/validateConfig';
import { RenderHookContext, useStudioView } from './context';
import { Icon } from './Icon';
import { badgeText } from './Palette';

/** First two short string settings of the node (never a writeOnly one), else the type's description. */
function summaryOf(description: string, config: Record<string, unknown>, configSchema: JSONSchema | undefined): string {
  const secret = (key: string) => configSchema?.properties?.[key]?.writeOnly === true;
  const own = Object.entries(config)
    .filter(([key]) => configSchema !== undefined && !secret(key))
    .map(([, v]) => v)
    .filter((v): v is string => typeof v === 'string' && v.length > 0 && v.length <= 60)
    .slice(0, 2)
    .join(' · ');

  return own !== '' ? own : description;
}

function spread(i: number, n: number): string {
  return `${((i + 1) / (n + 1)) * 100}%`;
}

function StudioNodeImpl({ id, data, selected }: NodeProps<StudioFlowNode>) {
  const t = useLabels();
  const { orientation, connectFrom } = useStudioView();
  const hook = useContext(RenderHookContext);
  hook.current?.(id);

  const { node, schema } = data;
  const lr = orientation === 'LR';
  const inPos = lr ? Position.Left : Position.Top;
  const outPos = lr ? Position.Right : Position.Bottom;
  const along = lr ? 'top' : 'left';

  const inputs = schema ? schema.inputs : (data.fallbackPorts as { inputs: string[] } | undefined)?.inputs.map((p) => ({ id: p, label: p })) ?? [];
  const outputs = schema ? schema.outputs : (data.fallbackPorts as { outputs: string[] } | undefined)?.outputs.map((p) => ({ id: p, label: p })) ?? [];
  const invalid = schema ? Object.keys(validateConfig(schema.configSchema, node.config)).length > 0 : false;
  const category = schema?.category ?? 'flow';

  const classes = ['fs-node', `fs-node--${category}`];
  if (!schema) classes.push('fs-node--unknown');
  // Entry blocks (no input, e.g. a trigger) and terminal ones (no output, e.g. a response) look distinct.
  if (schema && inputs.length === 0) classes.push('fs-node--entry');
  if (schema && outputs.length === 0 && inputs.length > 0) classes.push('fs-node--terminal');
  if (invalid) classes.push('fs-node--invalid');
  if (selected) classes.push('fs-node--selected');
  if (data.status) classes.push(`fs-node--status-${data.status}`);
  // Two-tap connect: light up the blocks that can take the wire, dim the origin.
  if (connectFrom) {
    if (connectFrom.nodeId === id) classes.push('fs-node--connect-source');
    else if (connectFrom.type === 'source' ? inputs.length > 0 : outputs.length > 0) classes.push('fs-node--connect-target');
  }

  return (
    <div
      className={classes.join(' ')}
      data-fs-node={id}
      data-fs-category={category}
      data-fs-status={data.status}
      data-fs-on-path={data.onPath === undefined ? undefined : String(data.onPath)}
      title={invalid ? t('node.invalid') : undefined}
    >
      {inputs.map((p, i) => (
        <Handle key={p.id} id={p.id} type="target" position={inPos} className="fs-handle fs-handle--in" style={{ [along]: spread(i, inputs.length) }} aria-label={p.label} />
      ))}
      <div className="fs-node__cat">
        <Icon name={schema ? schema.icon : 'lock'} category={schema?.category} />
        {schema ? t(`node.category.${category}`) : t('node.unknown')}
        {schema?.badge ? ' ' : null}
        {schema?.badge ? (
          <span className="fs-entry-badge fs-entry-badge--node" data-fs-badge={schema.badge}>
            {badgeText(schema.badge, t)}
          </span>
        ) : null}
      </div>
      <div className="fs-node__title">{schema ? schema.label : node.type}</div>
      {schema ? <div className="fs-node__summary">{summaryOf(schema.description, node.config, schema.configSchema)}</div> : null}
      {outputs.map((p, i) => (
        <Handle key={p.id} id={p.id} type="source" position={outPos} className={`fs-handle fs-handle--out fs-handle--port-${p.id}`} style={{ [along]: spread(i, outputs.length) }} aria-label={p.label}>
          {outputs.length > 1 ? <span className="fs-handle__label">{p.label}</span> : null}
        </Handle>
      ))}
    </div>
  );
}

/** Canvas node; memoised so editing one node never re-renders the others. */
export const StudioNode = memo(StudioNodeImpl);
