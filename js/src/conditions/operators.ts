import type { ConditionField, ConditionFieldType, ConditionOperator } from '../types';

/**
 * Operators offered per field type, limited to what the core evaluator
 * supports for that value: `between` is numeric only, and a list value can
 * only be tested with `is_empty`.
 */
export const operatorsByType: Record<ConditionFieldType, ConditionOperator[]> = {
  string: ['eq', 'neq', 'contains', 'starts_with', 'in', 'not_in', 'is_empty'],
  number: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'between', 'not_between', 'is_empty'],
  boolean: ['is_true', 'is_false'],
  date: ['before', 'after', 'within_days', 'is_empty'],
  datetime: ['before', 'after', 'within_days', 'is_empty'],
  time: ['before', 'after', 'is_empty'],
  enum: ['eq', 'neq', 'in', 'not_in'],
  ref: ['in', 'not_in', 'is_empty'],
  list: ['is_empty'],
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
