import type { ConditionField, ConditionFieldType, ConditionOperator } from '../types';

const ref: ConditionOperator[] = ['in', 'not_in'];

/** Operators offered per field type (DESIGN §5.1, limited to the core's operators). */
export const operatorsByType: Record<ConditionFieldType, ConditionOperator[]> = {
  persona: ref,
  azienda: ref,
  sede: ref,
  reparto: ref,
  causale: ref,
  ruolo: ref,
  contratto: ref,
  livello: ref,
  mansione: ref,
  tag: ref,
  enum: ['eq', 'neq', 'in'],
  number: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'between', 'not_between'],
  date: ['before', 'after', 'between', 'not_between', 'within_days'],
  bool: ['is_true', 'is_false'],
  text: ['contains', 'starts_with', 'eq', 'is_empty'],
};

/** The type's operators, narrowed by `field.operators` when given. */
export function operatorsFor(field: ConditionField): ConditionOperator[] {
  const all = operatorsByType[field.type] ?? [];

  return field.operators ? all.filter((op) => field.operators!.includes(op)) : all;
}

export type ValueShape = 'list' | 'pair' | 'none' | 'scalar';

export function shapeOf(op: ConditionOperator): ValueShape {
  if (op === 'in' || op === 'not_in') return 'list';
  if (op === 'between' || op === 'not_between') return 'pair';
  if (op === 'is_true' || op === 'is_false' || op === 'is_empty') return 'none';

  return 'scalar';
}
