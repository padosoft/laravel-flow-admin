import { createContext, useContext } from 'react';
import type { FieldRenderer, ResolveRefOptions } from '../types';

export interface FieldIds {
  id: string;
  describedBy?: string | undefined;
  invalid: boolean;
}

/** Ids of the field being rendered, so builtin controls can bind to the <label>. */
export const FieldContext = createContext<FieldIds | null>(null);

export const useField = (): FieldIds | null => useContext(FieldContext);

/** True inside a read-only SchemaForm: host renderers get it as `props.readOnly`. */
export const FormReadOnlyContext = createContext(false);

/** Host renderers available to nested controls (e.g. the conditions builder inside a form). */
export const RenderersContext = createContext<Record<string, FieldRenderer>>({});

/** Host lookup for `ref` condition fields, provided by FlowStudio to nested ConditionBuilders. */
export const RefOptionsContext = createContext<ResolveRefOptions | undefined>(undefined);
