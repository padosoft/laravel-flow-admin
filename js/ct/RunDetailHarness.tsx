import { mockupCatalog } from '../src/fixtures/catalog';
import { italianLabels } from '../src/fixtures/italianLabels';
import { mockupRun } from '../src/fixtures/mockupRun';
import { RunTimeline } from '../src/run/RunTimeline';
import { FlowStudio } from '../src/studio/FlowStudio';
import type { RunView } from '../src/types';

/** FlowStudio (painted run) next to RunTimeline, as in mockup 05. */
export function RunDetailHarness({ run = mockupRun, onRetry, onRerunNode }: { run?: RunView; onRetry?: (id?: string) => void; onRerunNode?: (id: string) => void }) {
  return (
    <div style={{ width: 1440, height: 900, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 420px', gap: 0 }}>
      <FlowStudio catalog={mockupCatalog} value={run.graph!} onChange={() => undefined} run={run} labels={italianLabels} />
      <div style={{ overflow: 'auto', padding: 16, borderLeft: '1px solid #e4e7ec', background: '#fff' }}>
        <RunTimeline run={run} labels={italianLabels} onRetry={onRetry} onRerunNode={onRerunNode} />
      </div>
    </div>
  );
}
