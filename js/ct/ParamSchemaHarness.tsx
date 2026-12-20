import { useState } from 'react';
import { italianLabels } from '../src/fixtures/italianLabels';
import { aiOutputTypes, procedureGroups, proceduresCatalog, proceduresGraph, procedureParamTypes } from '../src/fixtures/procedures';
import { ParamSchemaEditor } from '../src/params/ParamSchemaEditor';
import { toJsonSchema } from '../src/params/paramSchema';
import { FlowStudio } from '../src/studio/FlowStudio';
import type { GraphV2, ParamField } from '../src/types';

/** Procedure parameters editor in Italian, reporting every list and its JSON Schema. */
export function ParamSchemaHarness({ variant = 'parameters', onEmit }: { variant?: 'parameters' | 'output'; onEmit?: (fields: ParamField[], schema: unknown) => void }) {
  const [value, setValue] = useState<ParamField[]>([]);
  const types = variant === 'output' ? aiOutputTypes : procedureParamTypes;

  return (
    <div style={{ width: 520, padding: 16 }}>
      <ParamSchemaEditor
        value={value}
        variant={variant}
        types={types}
        maxFields={3}
        labels={italianLabels}
        aria-label="Dati da chiedere"
        onChange={(fields) => {
          setValue(fields);
          onEmit?.(fields, toJsonSchema(fields, { types, annotations: variant !== 'output' }));
        }}
      />
    </div>
  );
}

/** Studio with the procedures palette (sections, badges, terminal block). */
export function ProceduresStudioHarness({ onEmit }: { onEmit?: (g: GraphV2) => void }) {
  const [value, setValue] = useState(proceduresGraph);

  return (
    <div style={{ width: 1440, height: 900 }}>
      <FlowStudio
        catalog={proceduresCatalog}
        paletteGroups={procedureGroups}
        value={value}
        labels={italianLabels}
        onChange={(g) => {
          setValue(g);
          onEmit?.(g);
        }}
      />
    </div>
  );
}
