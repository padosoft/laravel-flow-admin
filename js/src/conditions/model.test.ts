import { describe, expect, it } from 'vitest';
import type { ConditionField, ConditionGroup } from '../types';
import { addGroup, addLeaf, defaultValueFor, depthOf, MAX_DEPTH, removeAt, updateAt } from './model';
import { operatorsByType, operatorsFor, shapeOf } from './operators';

const cliente: ConditionField = { key: 'cliente', label: 'Cliente', type: 'ref', refType: 'cliente' };
const giorni: ConditionField = { key: 'giorni', label: 'Giorni', type: 'number', unit: 'gg' };
const depth3: ConditionGroup = { op: 'and', items: [{ op: 'or', items: [{ op: 'and', items: [] }] }] };

describe('conditions model', () => {
  it('depthOf counts the root as 1', () => {
    expect(depthOf({ op: 'and', items: [] })).toBe(1);
    expect(depthOf(depth3)).toBe(3);
  });

  it('addGroup nests up to MAX_DEPTH and refuses depth 4', () => {
    expect(MAX_DEPTH).toBe(3);
    expect(depthOf(addGroup({ op: 'and', items: [{ op: 'or', items: [] }] }, [0]))).toBe(3);
    expect(() => addGroup(depth3, [0, 0])).toThrow();
  });

  it('addLeaf uses the first operator and its default value', () => {
    expect(addLeaf({ op: 'and', items: [] }, [], cliente)).toEqual({ op: 'and', items: [{ field: 'cliente', operator: 'in', value: [] }] });
    expect(addLeaf(depth3, [0], giorni).items[0]).toMatchObject({ items: [{ op: 'and', items: [] }, { field: 'giorni', operator: 'eq', value: null }] });
  });

  it('removeAt and updateAt work on nested paths without mutating', () => {
    const g: ConditionGroup = { op: 'and', items: [{ op: 'or', items: [{ field: 'giorni', operator: 'eq', value: 3 }] }] };
    const copy = structuredClone(g);
    expect(removeAt(g, [0, 0])).toEqual({ op: 'and', items: [{ op: 'or', items: [] }] });
    expect(updateAt(g, [0], { op: 'and' }).items[0]).toMatchObject({ op: 'and' });
    expect(updateAt(g, [], { op: 'or' }).op).toBe('or');
    expect(g).toEqual(copy);
  });

  it('changing operator to between resets an incompatible value', () => {
    const g: ConditionGroup = { op: 'and', items: [{ field: 'giorni', operator: 'eq', value: 3 }] };
    expect(updateAt(g, [0], { operator: 'between' }).items[0]).toMatchObject({ value: [null, null] });
  });

  it('keeps a compatible value when the operator changes', () => {
    const g: ConditionGroup = { op: 'and', items: [{ field: 'giorni', operator: 'eq', value: 3 }] };
    expect(updateAt(g, [0], { operator: 'gt' }).items[0]).toMatchObject({ value: 3 });
    const h: ConditionGroup = { op: 'and', items: [{ field: 'cliente', operator: 'in', value: ['c-1'] }] };
    expect(updateAt(h, [0], { operator: 'not_in' }).items[0]).toMatchObject({ value: ['c-1'] });
  });

  it('changing field resets operator and value', () => {
    const g: ConditionGroup = { op: 'and', items: [{ field: 'giorni', operator: 'gt', value: 3 }] };
    expect(updateAt(g, [0], { field: 'cliente' }, [cliente, giorni]).items[0]).toEqual({ field: 'cliente', operator: 'in', value: [] });
  });

  it('defaultValueFor', () => {
    expect(defaultValueFor('in', cliente)).toEqual([]);
    expect(defaultValueFor('between', giorni)).toEqual([null, null]);
    expect(defaultValueFor('within_days', giorni)).toBe(7);
    expect(defaultValueFor('is_true', giorni)).toBeNull();
    expect(defaultValueFor('eq', giorni)).toBeNull();
  });

  it('operators by type, restricted by field.operators', () => {
    // Aligned with the core evaluator: `between` is numeric only, a list value only supports is_empty.
    expect(operatorsByType.ref).toEqual(['in', 'not_in', 'is_empty']);
    expect(operatorsByType.enum).toEqual(['eq', 'neq', 'in', 'not_in']);
    expect(operatorsByType.number).toEqual(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'between', 'not_between', 'is_empty']);
    expect(operatorsByType.date).toEqual(['before', 'after', 'within_days', 'is_empty']);
    expect(operatorsByType.datetime).toEqual(['before', 'after', 'within_days', 'is_empty']);
    expect(operatorsByType.time).toEqual(['before', 'after', 'is_empty']);
    expect(operatorsByType.boolean).toEqual(['is_true', 'is_false']);
    expect(operatorsByType.string).toEqual(['eq', 'neq', 'contains', 'starts_with', 'in', 'not_in', 'is_empty']);
    expect(operatorsByType.list).toEqual(['is_empty']);
    expect(operatorsFor({ ...giorni, operators: ['gt', 'lt', 'contains'] })).toEqual(['gt', 'lt']);
  });

  it('knows the core 3 operators not_between (pair) and is_empty (no value)', () => {
    expect(operatorsByType.number).toContain('not_between');
    expect(operatorsByType.string).toContain('is_empty');
    expect(shapeOf('not_between')).toBe('pair');
    expect(shapeOf('is_empty')).toBe('none');
  });
});
