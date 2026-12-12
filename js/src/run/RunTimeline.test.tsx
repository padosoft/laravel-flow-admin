import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockupCatalog } from '../fixtures/catalog';
import { FlowStudio } from '../studio/FlowStudio';
import { formatDuration, RunTimeline } from './RunTimeline';
import { failedRun } from './testRun';

const items = () => screen.getAllByRole('listitem').map((li) => li.querySelector('.fs-step__label')!.textContent);

afterEach(() => {
  document.documentElement.lang = '';
});

describe('RunTimeline', () => {
  it('lists path nodes in order, then the nodes not reached', () => {
    render(<RunTimeline run={failedRun()} />);
    expect(items()).toEqual(['Richiesta creata', '3 condizioni (E)', "Decide l'AI", 'Approva richiesta', 'Notifica', 'Chiedi conferma', 'Notifica']);
    const last = screen.getAllByRole('listitem').at(-1)!;
    expect(last).toHaveTextContent('Not reached in this run');
  });

  it('shows durations, attempts, summary, operation and error', () => {
    render(<RunTimeline run={failedRun()} />);
    const avvisa = screen.getAllByRole('listitem')[4]!;
    expect(avvisa).toHaveTextContent('3 attempts');
    expect(within(avvisa).getByRole('alert')).toHaveTextContent('No reachable recipient');
    expect(screen.getAllByRole('listitem')[2]).toHaveTextContent('Restano 3 colleghi su 5');
    expect(screen.getAllByRole('listitem')[3]).toHaveTextContent('op_7Hk2');
    expect(screen.getAllByRole('listitem')[3]).toHaveTextContent('180 ms');
  });

  it('formats 1900 ms as 1,9 s with an it-IT document language', () => {
    document.documentElement.lang = 'it-IT';
    expect(formatDuration(1900)).toBe('1,9 s');
    expect(formatDuration(999)).toBe('999 ms');
    document.documentElement.lang = 'en';
    expect(formatDuration(1900)).toBe('1.9 s');
  });

  it('shows retry buttons only with the callback and can.retry', () => {
    const { rerender } = render(<RunTimeline run={failedRun({ can: { retry: false } })} onRetry={vi.fn()} onRerunNode={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Retry all' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Retry/ })).toBeNull();
    rerender(<RunTimeline run={failedRun()} />);
    expect(screen.queryByRole('button', { name: 'Retry all' })).toBeNull();
    rerender(<RunTimeline run={failedRun()} onRetry={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Retry all' })).toBeInTheDocument();
  });

  it('retry all is offered only once the run has finished', () => {
    const { rerender } = render(<RunTimeline run={failedRun({ status: 'running' })} onRetry={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Retry all' })).toBeNull();
    rerender(<RunTimeline run={failedRun({ status: 'partially_succeeded' })} onRetry={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Retry all' })).toBeInTheDocument();
  });

  it('while a retry request is pending every retry button is disabled', async () => {
    let finish!: () => void;
    const onRetry = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    render(<RunTimeline run={failedRun()} onRetry={onRetry} onRerunNode={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Retry all' }));
    expect(screen.getByRole('button', { name: 'Retry all' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Retry from here' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Retry all' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(screen.getByRole('button', { name: 'Retry all' })).toBeEnabled();
  });

  it('retry all and retry from the failed node', async () => {
    const onRetry = vi.fn();
    render(<RunTimeline run={failedRun()} onRetry={onRetry} />);
    await userEvent.click(screen.getByRole('button', { name: 'Retry all' }));
    expect(onRetry).toHaveBeenLastCalledWith();
    await userEvent.click(screen.getByRole('button', { name: 'Retry from here' }));
    expect(onRetry).toHaveBeenLastCalledWith('avvisa');
    expect(screen.getAllByRole('button', { name: 'Retry from here' })).toHaveLength(1);
  });

  it('reruns a single action; only actions that ran get the button', async () => {
    const onRerunNode = vi.fn();
    render(<RunTimeline run={failedRun()} onRerunNode={onRerunNode} />);
    expect(screen.getAllByRole('button', { name: 'Retry this action only' })).toHaveLength(2);
    await userEvent.click(within(screen.getAllByRole('listitem')[3]!).getByRole('button', { name: 'Retry this action only' }));
    expect(onRerunNode).toHaveBeenCalledWith('approva');
  });

  it('without a category the rerun button shows on every node that ran but the trigger', () => {
    const run = failedRun();
    run.nodes = run.nodes.map((n) => ({ ...n, category: null }));
    render(<RunTimeline run={run} onRerunNode={vi.fn()} />);
    expect(screen.getAllByRole('button', { name: 'Retry this action only' })).toHaveLength(4);
  });

  it('falls back to the node type when the server sent no label', () => {
    const run = failedRun();
    run.nodes = run.nodes.map(({ label: _label, ...n }) => n);
    render(<RunTimeline run={run} />);
    expect(items()[0]).toBe('richiesta.creata');
  });

  it('labels prop translates the timeline', () => {
    render(<RunTimeline run={failedRun()} onRetry={vi.fn()} labels={{ 'run.retryAll': 'Rilancia tutto' }} />);
    expect(screen.getByRole('button', { name: 'Rilancia tutto' })).toBeInTheDocument();
  });
});

describe('FlowStudio with a run', () => {
  it('is read-only, shows the run graph and paints the path', () => {
    const onChange = vi.fn();
    const empty = { schema_version: 1 as const, kind: 'laravel-flow' as const, metadata: {}, nodes: [], connections: [] };
    render(
      <div style={{ width: 1200, height: 800 }}>
        <FlowStudio catalog={mockupCatalog} value={empty} onChange={onChange} run={failedRun()} />
      </div>,
    );
    const node = (id: string) => document.querySelector(`[data-fs-node="${id}"]`) as HTMLElement;
    expect(node('conferma')).toHaveAttribute('data-fs-status', 'not_reached');
    expect(node('avvisa')).toHaveAttribute('data-fs-status', 'failed');
    expect(node('decide')).toHaveAttribute('data-fs-on-path', 'true');
    expect(screen.queryByRole('complementary', { name: 'Blocks' })).toBeNull();
    expect(screen.getByText('Read only')).toBeInTheDocument();
    fireEvent.keyDown(document.querySelector('.fs-root')!, { key: 'Delete' });
    expect(onChange).not.toHaveBeenCalled();
  });
});
