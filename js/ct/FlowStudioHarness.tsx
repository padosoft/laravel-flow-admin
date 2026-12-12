import { useState } from 'react';
import { mockupCatalog } from '../src/fixtures/catalog';
import { italianLabels } from '../src/fixtures/italianLabels';
import { mockupStudioGraph } from '../src/fixtures/mockupStudio';
import { FlowStudio } from '../src/studio/FlowStudio';
import type { GraphV2 } from '../src/types';

export function FlowStudioHarness({ initial, onEmit, readOnly, orientation, selectFirst }: { initial?: GraphV2; onEmit?: (g: GraphV2) => void; readOnly?: boolean; orientation?: 'LR' | 'TB'; selectFirst?: string }) {
  const [value, setValue] = useState(initial ?? mockupStudioGraph);

  return (
    <div style={{ width: 1440, height: 900 }} data-select-first={selectFirst}>
      <FlowStudio
        catalog={mockupCatalog}
        value={value}
        labels={italianLabels}
        readOnly={readOnly}
        orientation={orientation}
        onChange={(g) => {
          setValue(g);
          onEmit?.(g);
        }}
      />
    </div>
  );
}
