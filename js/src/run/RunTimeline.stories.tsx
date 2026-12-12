import type { Meta, StoryObj } from '@storybook/react-vite';
import { mockupCatalog } from '../fixtures/catalog';
import { italianLabels } from '../fixtures/italianLabels';
import { mockupRun } from '../fixtures/mockupRun';
import { FlowStudio } from '../studio/FlowStudio';
import type { RunView } from '../types';
import { RunTimeline } from './RunTimeline';

function RunDetail({ run }: { run: RunView }) {
  return (
    <div style={{ height: '100%', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 420px' }}>
      <FlowStudio catalog={mockupCatalog} value={run.graph!} onChange={() => undefined} run={run} labels={italianLabels} />
      <div className="fs-root" style={{ overflow: 'auto', padding: 16, borderLeft: '1px solid var(--fs-line)', background: 'var(--fs-surface)' }}>
        <RunTimeline run={run} labels={italianLabels} onRetry={() => undefined} onRerunNode={() => undefined} />
      </div>
    </div>
  );
}

const meta: Meta<typeof RunDetail> = { title: 'Run', component: RunDetail };
export default meta;

export const FailedWithRetry: StoryObj<typeof RunDetail> = { name: 'Failed with retry', args: { run: mockupRun } };
