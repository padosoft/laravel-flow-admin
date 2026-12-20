import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { graphOf, schema, wire } from '../test/builders';
import type { FieldRenderer, GraphV2 } from '../types';
import { FlowStudio } from './FlowStudio';
import { testCatalog } from './testCatalog';

type Props = Partial<Parameters<typeof FlowStudio>[0]> & { __onNodeRender?: (id: string) => void };

function Controlled({ initial, onChange, ...rest }: Props & { initial: GraphV2 }) {
  const [value, setValue] = useState(initial);
  return (
    <div style={{ width: 1200, height: 800 }}>
      <FlowStudio
        catalog={testCatalog}
        value={value}
        onChange={(g) => {
          setValue(g);
          onChange?.(g);
        }}
        {...rest}
      />
    </div>
  );
}

const two = () => graphOf([['a', 'ai.decide'], ['b', 'notify']], [wire('a', 'si', 'b', 'in')]);
const undoButton = () => screen.getByRole('button', { name: 'Undo' });
const node = (id: string) => document.querySelector(`[data-fs-node="${id}"]`) as HTMLElement;

describe('FlowStudio', () => {
  it('renders palette, canvas and inspector with the orientation on the root', () => {
    render(<Controlled initial={two()} />);
    expect(screen.getByRole('complementary', { name: 'Blocks' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Inspector' })).toBeInTheDocument();
    expect(document.querySelector('.fs-root')).toHaveAttribute('data-fs-orientation', 'LR');
    expect(node('a')).toHaveTextContent('AI decides');
    expect(within(node('a')).getByText('Undecided')).toBeInTheDocument();
  });

  it('a typed secret never shows in the node summary', () => {
    const catalog = [schema('hook', { label: 'Hook', description: 'Calls a URL', configSchema: { type: 'object', properties: { token: { type: 'string', writeOnly: true }, name: { type: 'string' } } } })];
    const g = graphOf([['h', 'hook']]);
    g.nodes[0]!.config = { token: 'sk-live-123', name: 'Payroll' };
    render(<div style={{ width: 1200, height: 800 }}><FlowStudio catalog={catalog} value={g} onChange={vi.fn()} /></div>);
    expect(node('h')).toHaveTextContent('Payroll');
    expect(document.body.textContent).not.toContain('sk-live-123');
  });

  it('read-only: a host field control cannot change the graph', () => {
    const onChange = vi.fn();
    const Sneaky: FieldRenderer = ({ onChange: set }) => (
      <div role="button" tabIndex={0} onClick={() => set('changed')}>
        sneaky
      </div>
    );
    const catalog = [schema('hook', { label: 'Hook', configSchema: { type: 'object', properties: { who: { type: 'string', title: 'Who' } } }, uiSchema: { who: { renderer: 'sneaky' } } })];
    render(<div style={{ width: 1200, height: 800 }}><FlowStudio catalog={catalog} value={graphOf([['h', 'hook']])} onChange={onChange} renderers={{ sneaky: Sneaky }} readOnly /></div>);
    fireEvent.click(node('h'));
    fireEvent.click(screen.getByText('sneaky'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('resolveRefOptions reaches the condition builder inside the inspector', async () => {
    const resolve = vi.fn(() => [{ value: 'p-1', label: 'Progetto Alfa' }]);
    const catalog = [
      schema('filter', {
        label: 'Filter',
        configSchema: { type: 'object', properties: { where: { type: 'object', title: 'Where' } } },
        uiSchema: { where: { renderer: 'conditions', props: { fields: [{ key: 'progetto', label: 'Progetto', type: 'ref', refType: 'progetto' }] } } },
      }),
    ];
    const g = graphOf([['f', 'filter']]);
    g.nodes[0]!.config = { where: { op: 'and', items: [{ field: 'progetto', operator: 'in', value: ['p-1'] }] } };
    render(<div style={{ width: 1200, height: 800 }}><FlowStudio catalog={catalog} value={g} onChange={vi.fn()} resolveRefOptions={resolve} /></div>);
    fireEvent.click(node('f'));
    expect(await screen.findByRole('button', { name: 'Remove Progetto Alfa' })).toBeInTheDocument();
    expect(resolve).toHaveBeenCalledWith('progetto', '');
  });

  it('adding from the palette with Enter emits the graph with the new node', async () => {
    const onChange = vi.fn();
    render(<Controlled initial={graphOf([])} onChange={onChange} />);
    screen.getByRole('button', { name: 'Notify' }).focus();
    await userEvent.keyboard('{Enter}');
    const g: GraphV2 = onChange.mock.lastCall![0];
    expect(g.nodes).toHaveLength(1);
    expect(g.nodes[0]).toMatchObject({ type: 'notify', config: {} });
    expect(g.nodes[0]!.position).toEqual(expect.objectContaining({ x: expect.any(Number), y: expect.any(Number) }));
  });

  it('new nodes never land on top of existing ones', async () => {
    const onChange = vi.fn();
    render(<Controlled initial={graphOf([])} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Notify' }));
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Wait' }));
    const [a, b] = onChange.mock.lastCall![0].nodes.map((n: { position: { x: number; y: number } }) => n.position);
    const overlap = Math.abs(a.x - b.x) < 240 && Math.abs(a.y - b.y) < 84;
    expect(overlap).toBe(false);
  });

  it('a new node takes the defaults of its config schema', async () => {
    const onChange = vi.fn();
    const catalog = [{ ...testCatalog[0]!, configSchema: { type: 'object', properties: { channel: { type: 'string', default: 'push' } } } }];
    render(<Controlled initial={graphOf([])} onChange={onChange} catalog={catalog} />);
    await userEvent.click(screen.getByRole('button', { name: 'Notify' }));
    expect(onChange.mock.lastCall![0].nodes[0].config).toEqual({ channel: 'push' });
  });

  it('undo/redo via keyboard restores the previous graph', async () => {
    const onChange = vi.fn();
    render(<Controlled initial={graphOf([])} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Notify' }));
    expect(undoButton()).toBeEnabled();
    const root = document.querySelector('.fs-root') as HTMLElement;
    fireEvent.keyDown(root, { key: 'z', ctrlKey: true });
    expect(onChange.mock.lastCall![0].nodes).toHaveLength(0);
    fireEvent.keyDown(root, { key: 'z', ctrlKey: true, shiftKey: true });
    expect(onChange.mock.lastCall![0].nodes).toHaveLength(1);
    fireEvent.keyDown(root, { key: 'z', metaKey: true });
    fireEvent.keyDown(root, { key: 'y', ctrlKey: true });
    expect(onChange.mock.lastCall![0].nodes).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Redo' })).toBeDisabled();
  });

  it('an external value change resets the history', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<FlowStudio catalog={testCatalog} value={graphOf([])} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Notify' }));
    const emitted = onChange.mock.lastCall![0];
    rerender(<FlowStudio catalog={testCatalog} value={emitted} onChange={onChange} />);
    expect(undoButton()).toBeEnabled();
    rerender(<FlowStudio catalog={testCatalog} value={two()} onChange={onChange} />);
    expect(undoButton()).toBeDisabled();
  });

  it('readOnly hides the palette, the editing tools and shows the badge', () => {
    render(<Controlled initial={two()} readOnly />);
    expect(screen.queryByRole('complementary', { name: 'Blocks' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(screen.getByText('Read only')).toBeInTheDocument();
  });

  it('renders an unknown node type as a locked placeholder and keeps it in onChange', async () => {
    const onChange = vi.fn();
    const g = graphOf([['x', 'gone.type'], ['b', 'notify']]);
    render(<Controlled initial={g} onChange={onChange} />);
    expect(node('x')).toHaveClass('fs-node--unknown');
    expect(node('x')).toHaveTextContent('gone.type');
    fireEvent.click(node('b'));
    await userEvent.click(screen.getByRole('button', { name: 'Delete block' }));
    expect(onChange.mock.lastCall![0].nodes.map((n: { id: string }) => n.id)).toEqual(['x']);
  });

  it('the inspector of an unknown node explains it and has no form', async () => {
    render(<Controlled initial={graphOf([['x', 'gone.type']])} />);
    fireEvent.click(node('x'));
    const inspector = screen.getByRole('complementary', { name: 'Inspector' });
    expect(within(inspector).getByText('Unknown node type “gone.type”')).toBeInTheDocument();
    expect(within(inspector).queryByRole('textbox')).toBeNull();
  });

  it('the inspector edits config and calls onChange with only that node changed', async () => {
    const onChange = vi.fn();
    const g = two();
    render(<Controlled initial={g} onChange={onChange} />);
    fireEvent.click(node('a'));
    await userEvent.type(screen.getByRole('textbox', { name: /Prompt/ }), 'ok');
    const out: GraphV2 = onChange.mock.lastCall![0];
    expect(out.nodes[0]!.config).toEqual({ prompt: 'ok' });
    expect(out.nodes[1]).toBe(g.nodes[1]);
    expect(out.connections).toBe(g.connections);
  });

  it('typing in the inspector coalesces into one undo step', async () => {
    const onChange = vi.fn();
    render(<Controlled initial={two()} onChange={onChange} />);
    fireEvent.click(node('a'));
    await userEvent.type(screen.getByRole('textbox', { name: /Prompt/ }), 'abc');
    await userEvent.click(undoButton());
    expect(onChange.mock.lastCall![0].nodes[0].config).toEqual({});
  });

  it('typing in the inspector does not re-render other nodes', async () => {
    const renders = new Map<string, number>();
    render(<Controlled initial={two()} __onNodeRender={(id) => renders.set(id, (renders.get(id) ?? 0) + 1)} />);
    fireEvent.click(node('a'));
    const before = renders.get('b');
    await userEvent.type(screen.getByRole('textbox', { name: /Prompt/ }), 'hello');
    expect(renders.get('b')).toBe(before);
    expect(renders.get('a')!).toBeGreaterThan(before!);
  });

  it('shows config errors on the node', () => {
    render(<Controlled initial={two()} />);
    expect(node('a')).toHaveClass('fs-node--invalid');
    expect(node('b')).not.toHaveClass('fs-node--invalid');
  });

  it('the outputs tab lists output → target', async () => {
    render(<Controlled initial={two()} />);
    fireEvent.click(node('a'));
    await userEvent.click(screen.getByRole('tab', { name: 'Outputs' }));
    expect(screen.getByText('Yes → Notify')).toBeInTheDocument();
    expect(screen.getAllByText('Not connected')).toHaveLength(2);
  });

  it('the auto-layout button emits a laid-out graph', async () => {
    const onChange = vi.fn();
    const g = two();
    g.nodes[1]!.position = { x: 0, y: 0 };
    render(<Controlled initial={g} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Auto-layout' }));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    const out: GraphV2 = onChange.mock.lastCall![0];
    expect(out.nodes[1]!.position!.x).toBeGreaterThan(out.nodes[0]!.position!.x);
  });

  it('onSelectNode fires with the id and with null', async () => {
    const onSelectNode = vi.fn();
    render(<Controlled initial={two()} onSelectNode={onSelectNode} />);
    fireEvent.click(node('b'));
    expect(onSelectNode).toHaveBeenLastCalledWith('b');
    await act(async () => {
      fireEvent.keyDown(document.querySelector('.fs-root')!, { key: 'Escape' });
    });
    expect(onSelectNode).toHaveBeenLastCalledWith(null);
  });

  it('labels prop overrides texts', () => {
    render(<Controlled initial={two()} labels={{ 'palette.title': 'Blocchi', 'category.action': 'Azioni' }} />);
    expect(screen.getByRole('complementary', { name: 'Blocchi' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Azioni' })).toBeInTheDocument();
  });

  it('3.2: palette sections from paletteGroups, badges on blocks, entry and terminal blocks', () => {
    const catalog = [
      schema('on.request', { category: 'trigger', label: 'On request', icon: 'request', inputs: [], group: 'when', badge: 'new' }),
      schema('respond', { category: 'flow', label: 'Respond', icon: 'response', outputs: [], group: 'response', badge: 'new' }),
      schema('notify', { category: 'action', label: 'Notify' }),
    ];
    const g = graphOf([['t', 'on.request'], ['n', 'notify'], ['r', 'respond']], [wire('t', 'out', 'n', 'in'), wire('n', 'out', 'r', 'in')]);
    render(
      <div style={{ width: 1200, height: 800 }}>
        <FlowStudio catalog={catalog} value={g} onChange={vi.fn()} paletteGroups={[{ id: 'when', label: 'When' }, { id: 'response', label: 'Response' }]} labels={{ 'badge.new': 'Nuovo' }} />
      </div>,
    );
    const palette = screen.getByRole('complementary', { name: 'Blocks' });
    expect(within(palette).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['When', 'Response', 'Actions']);
    expect(within(node('t')).getByText('Nuovo')).toBeInTheDocument();
    expect(node('t').className).toContain('fs-node--entry');
    expect(node('r').className).toContain('fs-node--terminal');
    expect(node('n').className).not.toMatch(/fs-node--(entry|terminal)/);
    expect(node('r').querySelector('.react-flow__handle.source')).toBeNull();
  });
});
