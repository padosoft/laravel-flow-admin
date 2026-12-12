import type { GraphV2 } from '../types';

/**
 * Structural equality of JSON-like values. Object key order is ignored, so a
 * graph that crossed a serialising bridge (JSON, an Expo DOM component) and
 * came back rebuilt compares equal to the original.
 */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;

  if (Array.isArray(a)) {
    const other = b as unknown[];
    return a.length === other.length && a.every((v, i) => deepEqual(v, other[i]));
  }

  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  const ka = Object.keys(ra).filter((k) => ra[k] !== undefined);
  const kb = Object.keys(rb).filter((k) => rb[k] !== undefined);

  return ka.length === kb.length && ka.every((k) => Object.prototype.hasOwnProperty.call(rb, k) && deepEqual(ra[k], rb[k]));
}

export const sameGraph = (a: GraphV2, b: GraphV2): boolean => deepEqual(a, b);

/** True when both graphs have nodes and none of them in common: another graph was loaded. */
export function isOtherGraph(a: GraphV2, b: GraphV2): boolean {
  if (a.nodes.length === 0 || b.nodes.length === 0) return false;
  const ids = new Set(a.nodes.map((n) => n.id));

  return !b.nodes.some((n) => ids.has(n.id));
}

/**
 * The undo coalescing key for an edit the host made from outside: `config:<id>`
 * when only the settings of one node changed (the same key the built-in
 * inspector uses, so typing in a host inspector is one undo step), else none.
 */
export function externalEditKey(before: GraphV2, after: GraphV2): string | undefined {
  if (before.nodes.length !== after.nodes.length || !deepEqual(before.connections, after.connections) || !deepEqual(before.metadata, after.metadata)) {
    return undefined;
  }

  let changed: string | undefined;
  for (let i = 0; i < after.nodes.length; i++) {
    const a = before.nodes[i]!;
    const b = after.nodes[i]!;
    if (a.id !== b.id || a.type !== b.type || !deepEqual(a.position, b.position)) return undefined;
    if (!deepEqual(a.config, b.config)) {
      if (changed !== undefined) return undefined;
      changed = b.id;
    }
  }

  return changed === undefined ? undefined : `config:${changed}`;
}
