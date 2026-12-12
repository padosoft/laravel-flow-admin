import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type CSSProperties } from 'react';
import { mockupCatalog } from '../fixtures/catalog';
import { italianLabels } from '../fixtures/italianLabels';
import { mockupStudioGraph } from '../fixtures/mockupStudio';
import type { GraphV2 } from '../types';
import type { FlowPosition, StudioCommand } from './commands';
import { FlowStudio } from './FlowStudio';

/**
 * "Touch + canvas only": what an Expo DOM component ('use dom') hosts. The
 * Studio draws only the canvas; the grey shell stands for the native app,
 * which owns palette, inspector and save. Everything crossing the boundary is
 * serializable: graph, selection and commands go in as props, top-level
 * callbacks come out with plain data.
 */
type CommandBody = StudioCommand extends infer C ? (C extends StudioCommand ? Omit<C, 'id'> : never) : never;

function NativeShell({ width, height }: { width: number; height: number }) {
  const [value, setValue] = useState<GraphV2>(mockupStudioGraph);
  const [selected, setSelected] = useState<string | null>(null);
  // On a phone the graph is laid out top to bottom once, through a command.
  const [commands, setCommands] = useState<StudioCommand[]>(() => (width < 600 ? [{ id: 'layout', type: 'autoLayout' }] : []));
  const [palette, setPalette] = useState<{ at: FlowPosition; after: string | null } | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const send = (c: CommandBody) => setCommands((list) => [...list, { ...c, id: `c${list.length + 1}` } as StudioCommand]);
  const note = (line: string) => setLog((l) => [line, ...l].slice(0, 4));

  const bar: CSSProperties = { display: 'flex', gap: 6, padding: 8, background: '#0b1220', color: '#fff', alignItems: 'center', flexWrap: 'wrap' };
  const btn: CSSProperties = { minHeight: 44, padding: '0 12px', borderRadius: 10, border: 0, font: '600 14px system-ui' };
  const actions = mockupCatalog.filter((s) => s.category === 'action' && !s.disabledReason).slice(0, 4);

  return (
    <div style={{ width, height, margin: 16, display: 'flex', flexDirection: 'column', border: '1px solid #c7d2fe', borderRadius: 16, overflow: 'hidden', background: '#fff' }}>
      <div style={bar}>
        <b style={{ marginRight: 'auto' }}>native</b>
        <button type="button" style={btn} onClick={() => send({ type: 'undo' })}>Annulla</button>
        <button type="button" style={btn} onClick={() => send({ type: 'redo' })}>Ripeti</button>
        <button type="button" style={btn} onClick={() => send({ type: 'fitView' })}>Adatta</button>
        <button type="button" style={btn} onClick={() => setPalette({ at: { x: 0, y: 0 }, after: selected })}>+ Passo</button>
      </div>
      <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
        <FlowStudio
          catalog={mockupCatalog}
          value={value}
          labels={italianLabels}
          layout="canvas"
          touchMode
          orientation={width < 600 ? 'TB' : 'LR'}
          selectedNodeId={selected}
          commands={commands}
          onSelectNode={(id) => {
            setSelected(id);
            note(`onSelectNode(${id ?? 'null'})`);
          }}
          onRequestAddNode={(at, after) => setPalette({ at, after })}
          onGraphChange={(g) => {
            setValue(g);
            note(`onGraphChange(${g.nodes.length} nodi, ${g.connections.length} fili)`);
          }}
          onCommandResult={(r) => note(`onCommandResult(${r.type}, ${r.ok ? 'ok' : 'rifiutato'})`)}
        />
        {palette ? (
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, background: '#fff', borderTop: '1px solid #e4e7ec', padding: 12, display: 'grid', gap: 8 }}>
            <b>Aggiungi passo{palette.after ? ' dopo il selezionato' : ''} (palette nativa)</b>
            {actions.map((s) => (
              <button
                key={s.type}
                type="button"
                style={{ ...btn, background: '#eef0ff', textAlign: 'left' }}
                onClick={() => {
                  send(palette.after ? { type: 'addNode', nodeType: s.type, after: palette.after, select: true } : { type: 'addNode', nodeType: s.type, position: palette.at, select: true });
                  setPalette(null);
                }}
              >
                {s.label}
              </button>
            ))}
            <button type="button" style={btn} onClick={() => setPalette(null)}>Chiudi</button>
          </div>
        ) : null}
      </div>
      <div style={{ ...bar, background: '#f8f9fb', color: '#344054', font: '12px ui-monospace, monospace', display: 'block' }}>
        {selected ? <div>ispettore nativo: {selected}</div> : <div>tocca un blocco · due tocchi sul fondo per aggiungere</div>}
        {log.map((l, i) => (
          <div key={i}>{l}</div>
        ))}
      </div>
    </div>
  );
}

const meta: Meta<typeof NativeShell> = {
  title: 'Studio/Touch + canvas only',
  component: NativeShell,
};

export default meta;
type Story = StoryObj<typeof NativeShell>;

export const Phone: Story = { name: 'Phone 390×844', args: { width: 390, height: 844 } };

export const Tablet: Story = { name: 'Tablet 1194×834', args: { width: 1194, height: 834 } };
