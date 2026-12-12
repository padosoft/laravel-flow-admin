import { expect, test } from '@playwright/experimental-ct-react';
import type { Locator, Page } from '@playwright/test';
import type { GraphV2 } from '../src/types';
import { FlowStudioHarness } from './FlowStudioHarness';

test.use({ viewport: { width: 1440, height: 900 } });

const trigger: GraphV2 = {
  schema_version: 1,
  kind: 'laravel-flow',
  metadata: {},
  nodes: [{ id: 'decide', type: 'ai.decide', config: { domanda: 'Il rimborso è giustificato?' }, position: { x: 0, y: 120 } }],
  connections: [],
};

async function dragHandle(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
}

test('drag "Approva richiesta" onto the canvas and wire Sì → its input', async ({ mount, page }) => {
  const emitted: GraphV2[] = [];
  const c = await mount(<FlowStudioHarness initial={trigger} onEmit={(g) => emitted.push(g)} />);

  await c.getByRole('button', { name: 'Approva richiesta' }).dragTo(c.locator('.react-flow__pane'), { targetPosition: { x: 700, y: 300 } });
  await expect.poll(() => emitted.at(-1)?.nodes.length).toBe(2);
  const added = emitted.at(-1)!.nodes[1]!;
  expect(added.type).toBe('richiesta.approva');

  await dragHandle(page, c.locator('[data-fs-node="decide"] .react-flow__handle[data-handleid="si"]'), c.locator(`[data-fs-node="${added.id}"] .react-flow__handle[data-handleid="in"]`));
  await expect.poll(() => emitted.at(-1)?.connections).toEqual([{ sourceNodeId: 'decide', sourcePortKey: 'si', targetNodeId: added.id, targetPortKey: 'in' }]);
  await expect(c.locator('.react-flow__edge')).toHaveCount(1);
});

test('a wire is refused when the output is already used', async ({ mount, page }) => {
  const emitted: GraphV2[] = [];
  const c = await mount(<FlowStudioHarness onEmit={(g) => emitted.push(g)} />);
  // decide.si already goes to "approva": wiring it to "conferma" must be refused.
  await dragHandle(page, c.locator('[data-fs-node="decide"] .react-flow__handle[data-handleid="si"]'), c.locator('[data-fs-node="conferma"] .react-flow__handle[data-handleid="in"]'));
  await expect(c.getByRole('status').filter({ hasText: 'già collegata' })).toBeVisible();
  expect(emitted).toEqual([]);
});

test('minimap, controls and zoom hint are visible', async ({ mount }) => {
  const c = await mount(<FlowStudioHarness />);
  await expect(c.locator('.react-flow__minimap')).toBeVisible();
  await expect(c.locator('.react-flow__minimap .fs-mm--ai')).toHaveCount(1);
  await expect(c.locator('.react-flow__controls')).toBeVisible();
  await expect(c.getByText(/\d+% · trascina dalla palette/)).toBeVisible();
});

test('studio matches the mockup layout', async ({ mount }) => {
  const c = await mount(<FlowStudioHarness />);
  await c.locator('[data-fs-node="decide"]').click();
  await expect(c.getByRole('complementary', { name: 'Ispettore' })).toContainText("Decide l'AI");
  await expect(c).toHaveScreenshot('studio-mockup.png');
});

test('palette, node and toolbar icons are drawn (inline SVG, themed by currentColor)', async ({ mount }) => {
  const c = await mount(<FlowStudioHarness />);
  const icons = c.locator('.fs-palette .fs-icon');
  expect(await icons.count()).toBeGreaterThan(5);
  for (const icon of await icons.all()) {
    const box = (await icon.boundingBox())!;
    expect(box.width).toBeGreaterThan(8);
    await expect(icon.locator('svg path')).toHaveCount(1);
  }
  await expect(c.locator('[data-fs-node] .fs-node__cat .fs-icon svg').first()).toBeVisible();
  await expect(c.getByRole('toolbar').locator('.fs-icon svg')).toHaveCount(3);
  // The stroke follows the category colour of the palette tile.
  const tile = c.locator('.fs-palette__icon.fs-cat-bg--trigger').first();
  const [tileColor, stroke] = await Promise.all([tile.evaluate((el) => getComputedStyle(el).color), tile.locator('svg').evaluate((el) => getComputedStyle(el).stroke)]);
  expect(stroke).toBe(tileColor);
});
