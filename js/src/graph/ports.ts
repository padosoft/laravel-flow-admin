import type { NodeTypeSchema } from '../types';

/** Target port keys of a node type: the declared input ids (contract: 'in' for a single input). */
export function inputPortKeys(schema: NodeTypeSchema): string[] {
  return schema.inputs.map((p) => p.id);
}

/** Source port keys of a node type: the declared output ids. */
export function outputPortKeys(schema: NodeTypeSchema): string[] {
  return schema.outputs.map((p) => p.id);
}
