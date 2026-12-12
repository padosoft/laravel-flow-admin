import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { graphOf, wire } from '../test/builders';
import type { GraphV2 } from '../types';
import type { FlowStudioHandle, StudioCommand } from './commands';
import { FlowStudio, type FlowStudioProps } from './FlowStudio';
import { testCatalog } from './testCatalog';

const two = () => graphOf([['a', 'ai.decide'], ['b', 'notify']], [wire('a', 'si', 'b', 'in')]);
const node = (id: string) => document.querySelector(`[data-fs-node="${id}"]`) as HTMLElement;
const undoButton = () => screen.getByRole('button', { name: 'Undo' });
const box = (children: React.ReactNode) => <div style={{ width: 1200, height: 800 }}>{children}</div>;

function Controlled({ initial, onChange, ...rest }: Partial<FlowStudioProps> & { initial: GraphV2 }) {
  const [value, setValue] = useState(initial);
  return box(
    <FlowStudio
      catalog={testCatalog}
      value={value}
      onChange={(g) => {
        setValue(g);
        onChange?.(g);
      }}
      {...rest}
    />,
  );
}

describe('history kept across host updates (3.1)', () => {
  it('a structural copy of the emitted graph (bridge echo) keeps the history', async () => {
    const onChange = vi.fn();
    const { rerender } = render(box(<FlowStudio catalog={testCatalog} value={graphOf([])} onChange={onChange} />));
    await userEvent.click(screen.getByRole('button', { name: 'Notify' }));
    const copy = JSON.parse(JSON.stringify(onChange.mock.lastCall![0]));
    rerender(box(<FlowStudio catalog={testCatalog} value={copy} onChange={onChange} />));
    expect(undoButton()).toBeEnabled();
  });

  it('a host edit of the same graph is one undoable step and the earlier steps survive', async () => {
    const onChange = vi.fn();
    const start = two();
    const { rerender } = render(box(<FlowStudio catalog={testCatalog} value={start} onChange={onChange} />));
    await userEvent.click(screen.getByRole('button', { name: 'Wait' }));
    const added: GraphV2 = onChange.mock.lastCall![0];
    rerender(box(<FlowStudio catalog={testCatalog} value={added} onChange={onChange} />));
    // The host's native inspector changes the prompt of "a", twice (typing): one step.
    const edit = (prompt: string): GraphV2 => ({ ...added, nodes: added.nodes.map((n) => (n.id === 'a' ? { ...n, config: { prompt } } : n)) });
    rerender(box(<FlowStudio catalog={testCatalog} value={edit('o')} onChange={onChange} />));
    rerender(box(<FlowStudio catalog={testCatalog} value={edit('ok')} onChange={onChange} />));
    expect(undoButton()).toBeEnabled();
    await userEvent.click(undoButton());
    expect(onChange.mock.lastCall![0].nodes[0].config).toEqual({});
    expect(onChange.mock.lastCall![0].nodes).toHaveLength(3);
    rerender(box(<FlowStudio catalog={testCatalog} value={onChange.mock.lastCall![0]} onChange={onChange} />));
    await userEvent.click(undoButton());
    expect(onChange.mock.lastCall![0].nodes).toHaveLength(2);
  });

  it('a new historyKey restarts the history', async () => {
    const onChange = vi.fn();
    const { rerender } = render(box(<FlowStudio catalog={testCatalog} value={two()} onChange={onChange} historyKey="v1" />));
    await userEvent.click(screen.getByRole('button', { name: 'Wait' }));
    const g = onChange.mock.lastCall![0];
    rerender(box(<FlowStudio catalog={testCatalog} value={g} onChange={onChange} historyKey="v1" />));
    expect(undoButton()).toBeEnabled();
    rerender(box(<FlowStudio catalog={testCatalog} value={g} onChange={onChange} historyKey="v2" />));
    expect(undoButton()).toBeDisabled();
  });
});

describe('canvas-only layout and commands (3.1)', () => {
  it('hides toolbar, palette and inspector; the canvas stays', () => {
    render(box(<FlowStudio catalog={testCatalog} value={two()} layout="canvas" />));
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(screen.queryByRole('complementary', { name: 'Blocks' })).toBeNull();
    expect(screen.queryByRole('complementary', { name: 'Inspector' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Flow canvas' })).toBeInTheDocument();
    expect(document.querySelector('.fs-root')).toHaveAttribute('data-fs-layout', 'canvas');
  });

  it('touch mode: touch class, touch hint, no minimap', () => {
    render(box(<FlowStudio catalog={testCatalog} value={two()} layout="canvas" touchMode />));
    expect(document.querySelector('.fs-root')).toHaveClass('fs-studio--touch');
    expect(document.querySelector('.react-flow__minimap')).toBeNull();
    expect(screen.getByText(/Pinch to zoom/)).toBeInTheDocument();
  });

  it('commands run once per id, report their result and keep a working copy without echo', async () => {
    const onGraphChange = vi.fn();
    const onCommandResult = vi.fn();
    const onSelectNode = vi.fn();
    const start = two();
    const view = (commands: StudioCommand[]) =>
      box(<FlowStudio catalog={testCatalog} value={start} layout="canvas" onGraphChange={onGraphChange} onCommandResult={onCommandResult} onSelectNode={onSelectNode} commands={commands} />);
    const add: StudioCommand = { id: 1, type: 'addNode', nodeType: 'wait', after: 'a', select: true };
    const { rerender } = render(view([add]));
    await waitFor(() => expect(onCommandResult).toHaveBeenCalledTimes(1));
    const added = onCommandResult.mock.lastCall![0];
    expect(added).toMatchObject({ id: 1, type: 'addNode', ok: true });
    const g: GraphV2 = onGraphChange.mock.lastCall![0];
    expect(g.nodes.map((n) => n.id)).toContain(added.nodeId);
    // "si" is taken: the first free output of "a" is "no".
    expect(g.connections).toContainEqual(wire('a', 'no', added.nodeId, 'in'));
    // No echo from the host: the canvas still shows the new node, selected.
    expect(node(added.nodeId)).toBeInTheDocument();
    await waitFor(() => expect(onSelectNode).toHaveBeenLastCalledWith(added.nodeId));

    rerender(view([add, { id: 2, type: 'updateNodeConfig', nodeId: 'a', config: { prompt: 'ok' } }]));
    await waitFor(() => expect(onCommandResult).toHaveBeenCalledTimes(2));
    expect(onGraphChange.mock.lastCall![0].nodes[0].config).toEqual({ prompt: 'ok' });
    expect(onGraphChange.mock.lastCall![0].nodes).toHaveLength(3);

    rerender(view([add, { id: 2, type: 'updateNodeConfig', nodeId: 'a', config: { prompt: 'ok' } }, { id: 3, type: 'undo' }, { id: 4, type: 'undo' }]));
    await waitFor(() => expect(onCommandResult).toHaveBeenCalledTimes(4));
    expect(onGraphChange.mock.lastCall![0].nodes).toHaveLength(2);

    rerender(view([{ id: 5, type: 'selectNode', nodeId: 'b' }, { id: 6, type: 'addNode', nodeType: 'refund' }]));
    await waitFor(() => expect(onCommandResult).toHaveBeenCalledTimes(6));
    expect(onSelectNode).toHaveBeenLastCalledWith('b');
    expect(onCommandResult.mock.lastCall![0]).toEqual({ id: 6, type: 'addNode', ok: false, nodeId: null });
  });

  it('a late echo of a superseded graph does not undo the newer edit', async () => {
    const onGraphChange = vi.fn();
    const ref = createRef<FlowStudioHandle>();
    const start = two();
    const view = (value: GraphV2) => box(<FlowStudio ref={ref} catalog={testCatalog} value={value} layout="canvas" onGraphChange={onGraphChange} />);
    const { rerender } = render(view(start));
    act(() => void ref.current!.addNode('wait'));
    const g1: GraphV2 = onGraphChange.mock.lastCall![0];
    act(() => void ref.current!.addNode('notify'));
    const g2: GraphV2 = onGraphChange.mock.lastCall![0];
    rerender(view(JSON.parse(JSON.stringify(g1))));
    expect(ref.current!.getGraph().nodes).toHaveLength(4);
    rerender(view(JSON.parse(JSON.stringify(g2))));
    expect(ref.current!.getGraph().nodes).toHaveLength(4);
    act(() => ref.current!.undo());
    expect(ref.current!.getGraph().nodes).toHaveLength(3);
  });

  it('the ref handle adds, updates, removes and refuses edits when read only', () => {
    const ref = createRef<FlowStudioHandle>();
    const onChange = vi.fn();
    const { rerender } = render(<Controlled ref={ref} initial={two()} onChange={onChange} />);
    let id: string | null = null;
    act(() => {
      id = ref.current!.addNode('notify', { position: { x: 10, y: 20 } });
    });
    expect(ref.current!.getGraph().nodes.find((n) => n.id === id)?.position).toEqual({ x: 10, y: 20 });
    act(() => ref.current!.removeNodes([id!]));
    expect(ref.current!.getGraph().nodes).toHaveLength(2);
    rerender(<Controlled ref={ref} initial={two()} onChange={onChange} readOnly />);
    expect(ref.current!.addNode('notify')).toBeNull();
  });

  it('selectedNodeId selects on the canvas and notifies onSelectNode', async () => {
    const onSelectNode = vi.fn();
    const { rerender } = render(box(<FlowStudio catalog={testCatalog} value={two()} layout="canvas" selectedNodeId={null} onSelectNode={onSelectNode} />));
    rerender(box(<FlowStudio catalog={testCatalog} value={two()} layout="canvas" selectedNodeId="b" onSelectNode={onSelectNode} />));
    await waitFor(() => expect(node('b')).toHaveClass('fs-node--selected'));
    expect(onSelectNode).toHaveBeenLastCalledWith('b');
  });

  it('a double tap on the background asks the host to add a node there', () => {
    const onRequestAddNode = vi.fn();
    render(box(<FlowStudio catalog={testCatalog} value={graphOf([])} layout="canvas" touchMode onRequestAddNode={onRequestAddNode} />));
    expect(screen.getByText('Double-tap the canvas to add a block')).toBeInTheDocument();
    const pane = document.querySelector('.react-flow__pane')!;
    fireEvent.click(pane, { clientX: 100, clientY: 100 });
    expect(onRequestAddNode).not.toHaveBeenCalled();
    fireEvent.click(pane, { clientX: 104, clientY: 102 });
    expect(onRequestAddNode).toHaveBeenCalledTimes(1);
    const [position, after] = onRequestAddNode.mock.lastCall!;
    expect(position).toEqual({ x: expect.any(Number), y: expect.any(Number) });
    expect(after).toBeNull();
  });
});

describe('localised field validation (3.1)', () => {
  it('field errors come from labels by keyword', () => {
    const { unmount } = render(<Controlled initial={two()} />);
    fireEvent.click(node('a'));
    expect(screen.getByText('This field is required')).toBeInTheDocument();
    unmount();
    render(<Controlled initial={two()} labels={{ 'validation.required': 'Campo obbligatorio' }} />);
    fireEvent.click(node('a'));
    expect(screen.getByText('Campo obbligatorio')).toBeInTheDocument();
    expect(screen.queryByText(/must have required property/)).toBeNull();
  });
});
