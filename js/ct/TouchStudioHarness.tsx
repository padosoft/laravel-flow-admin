import { useRef, useState } from 'react';
import { mockupCatalog } from '../src/fixtures/catalog';
import { italianLabels } from '../src/fixtures/italianLabels';
import { FlowStudio } from '../src/studio/FlowStudio';
import type { FlowStudioHandle } from '../src/studio/commands';
import type { GraphV2 } from '../src/types';

/** Three blocks: a decision with free outputs and two unconnected actions. */
export const touchGraph: GraphV2 = {
  schema_version: 1,
  kind: 'laravel-flow',
  metadata: {},
  nodes: [
    { id: 'decide', type: 'ai.decide', config: { domanda: 'Il reparto resta coperto?' }, position: { x: 0, y: 0 } },
    { id: 'approva', type: 'richiesta.approva', config: {}, position: { x: 0, y: 220 } },
    { id: 'conferma', type: 'chiedi_conferma', config: {}, position: { x: 0, y: 440 } },
  ],
  connections: [],
};

/**
 * Simulates a native host around an Expo DOM component: canvas-only Studio in
 * touch mode, graphs echoed back asynchronously as JSON copies (the bridge),
 * native buttons for undo and for an inspector edit (a new `value`).
 */
/** Same blocks, wired: decide «Sì» → approva → conferma. */
const wiredGraph: GraphV2 = {
  ...touchGraph,
  connections: [
    { sourceNodeId: 'decide', sourcePortKey: 'si', targetNodeId: 'approva', targetPortKey: 'in' },
    { sourceNodeId: 'approva', sourcePortKey: 'out', targetNodeId: 'conferma', targetPortKey: 'in' },
  ],
};

export function TouchStudioHarness({
  onEmit,
  onSelect,
  wired = false,
  initialOrientation = 'TB',
}: {
  onEmit?: (g: GraphV2) => void;
  onSelect?: (id: string | null) => void;
  wired?: boolean;
  initialOrientation?: 'LR' | 'TB';
}) {
  const graph = wired ? wiredGraph : touchGraph;
  const [value, setValue] = useState(graph);
  const [orientation, setOrientation] = useState(initialOrientation);
  const latest = useRef(graph);
  const studio = useRef<FlowStudioHandle>(null);

  return (
    <div style={{ width: '100vw', height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', gap: 8, padding: 8 }}>
        <button type="button" onClick={() => studio.current?.undo()}>
          native-undo
        </button>
        <button
          type="button"
          onClick={() => {
            const g = latest.current;
            setValue({ ...g, nodes: g.nodes.map((n) => (n.id === 'approva' ? { ...n, config: { ...n.config, nota: 'dal nativo' } } : n)) });
          }}
        >
          native-edit
        </button>
        <button type="button" onClick={() => setOrientation((o) => (o === 'LR' ? 'TB' : 'LR'))}>
          native-orientation
        </button>
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <FlowStudio
          ref={studio}
          catalog={mockupCatalog}
          value={value}
          labels={italianLabels}
          layout="canvas"
          touchMode
          orientation={orientation}
          onSelectNode={(id) => onSelect?.(id)}
          onGraphChange={(g) => {
            latest.current = g;
            onEmit?.(g);
            const copy = JSON.parse(JSON.stringify(g)) as GraphV2;
            setTimeout(() => setValue(copy), 30);
          }}
        />
      </div>
    </div>
  );
}
