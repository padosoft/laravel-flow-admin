import type { ConditionField, ConditionGroup, FieldRenderer } from '../types';
import { ConditionBuilder } from './ConditionBuilder';
import { isGroup } from './model';

/** Builtin `conditions` field renderer: `props.fields` lists the ConditionField[]. */
export const ConditionsField: FieldRenderer = ({ value, onChange, props }) => {
  const fields = Array.isArray(props?.fields) ? (props.fields as ConditionField[]) : [];
  const group: ConditionGroup = value !== null && typeof value === 'object' && isGroup(value as ConditionGroup) ? (value as ConditionGroup) : { op: 'and', items: [] };

  return <ConditionBuilder fields={fields} value={group} onChange={onChange} readOnly={props?.readOnly === true} />;
};
