import type { ConditionField, ConditionGroup, ConditionLeaf, ConditionOperator } from '../types';
import { operatorsFor, shapeOf } from './operators';

export const MAX_DEPTH = 3;

export const isGroup = (item: ConditionGroup | ConditionLeaf): item is ConditionGroup =>
  typeof item === 'object' && item !== null && 'items' in item && Array.isArray((item as ConditionGroup).items);

/** Nesting depth; the root group is 1. */
export function depthOf(g: ConditionGroup): number {
  return 1 + Math.max(0, ...g.items.filter(isGroup).map(depthOf));
}

export function defaultValueFor(op: ConditionOperator, _field: ConditionField): unknown {
  switch (op) {
    case 'in':
    case 'not_in':
      return [];
    case 'between':
    case 'not_between':
      return [null, null];
    case 'within_days':
      return 7;
    default:
      return null;
  }
}

function fits(op: ConditionOperator, value: unknown): boolean {
  switch (shapeOf(op)) {
    case 'list':
      return Array.isArray(value);
    case 'pair':
      return Array.isArray(value) && value.length === 2;
    case 'none':
      return value === null;
    default:
      return !Array.isArray(value) && (value === null || typeof value !== 'object');
  }
}

/** Rewrites the group at `path` (indexes into nested `items`). */
function withGroupAt(g: ConditionGroup, path: number[], fn: (target: ConditionGroup) => ConditionGroup): ConditionGroup {
  if (path.length === 0) return fn(g);
  const [head, ...rest] = path;
  const child = g.items[head!];
  if (!child || !isGroup(child)) throw new Error(`No group at index ${head}`);

  return { ...g, items: g.items.map((item, i) => (i === head ? withGroupAt(child, rest, fn) : item)) };
}

function depthAt(g: ConditionGroup, path: number[]): number {
  let depth = 1;
  let cur = g;
  for (const i of path) {
    const next = cur.items[i];
    if (!next || !isGroup(next)) break;
    cur = next;
    depth++;
  }

  return depth;
}

export function addLeaf(g: ConditionGroup, path: number[], field: ConditionField): ConditionGroup {
  const operator = operatorsFor(field)[0] ?? 'eq';

  return withGroupAt(g, path, (t) => ({ ...t, items: [...t.items, { field: field.key, operator, value: defaultValueFor(operator, field) }] }));
}

/** Appends an empty AND group inside the group at `path`; throws past MAX_DEPTH. */
export function addGroup(g: ConditionGroup, path: number[]): ConditionGroup {
  if (depthAt(g, path) + 1 > MAX_DEPTH) throw new Error(`Conditions can be nested at most ${MAX_DEPTH} levels deep`);

  return withGroupAt(g, path, (t) => ({ ...t, items: [...t.items, { op: 'and', items: [] }] }));
}

export function removeAt(g: ConditionGroup, path: number[]): ConditionGroup {
  if (path.length === 0) return { ...g, items: [] };
  const parent = path.slice(0, -1);
  const index = path[path.length - 1]!;

  return withGroupAt(g, parent, (t) => ({ ...t, items: t.items.filter((_, i) => i !== index) }));
}

type Patch = Partial<ConditionLeaf> | { op: 'and' | 'or' };

/**
 * Patches the item at `path`. A group takes `{op}`; a leaf takes field /
 * operator / value. A new operator keeps the value only if its shape still
 * fits; a new field (resolved through `fields`) resets operator and value.
 */
export function updateAt(g: ConditionGroup, path: number[], patch: Patch, fields: ConditionField[] = []): ConditionGroup {
  if ('op' in patch && patch.op) {
    return withGroupAt(g, path, (t) => ({ ...t, op: patch.op! }));
  }

  const parent = path.slice(0, -1);
  const index = path[path.length - 1]!;
  const leafPatch = patch as Partial<ConditionLeaf>;

  return withGroupAt(g, parent, (t) => ({
    ...t,
    items: t.items.map((item, i) => {
      if (i !== index || isGroup(item)) return item;

      if (leafPatch.field !== undefined && leafPatch.field !== item.field) {
        const field = fields.find((f) => f.key === leafPatch.field);
        const operator = field ? (operatorsFor(field)[0] ?? 'eq') : item.operator;

        return { field: leafPatch.field, operator, value: field ? defaultValueFor(operator, field) : null };
      }

      const next: ConditionLeaf = { ...item, ...leafPatch };
      if (leafPatch.operator !== undefined && leafPatch.value === undefined && !fits(next.operator, next.value)) {
        const field = fields.find((f) => f.key === next.field) ?? ({ key: next.field, label: next.field, type: 'string' } as ConditionField);
        next.value = defaultValueFor(next.operator, field);
      }

      return next;
    }),
  }));
}
