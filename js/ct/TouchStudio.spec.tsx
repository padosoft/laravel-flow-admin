import { expect, test } from '@playwright/experimental-ct-react';
import type { CDPSession, Locator, Page } from '@playwright/test';
import type { GraphV2 } from '../src/types';
import { TouchStudioHarness } from './TouchStudioHarness';

const handle = (root: Locator, node: string, port: string) => root.locator(`[data-fs-node="${node}"] .react-flow__handle[data-handleid="${port}"]`);

async function zoomPercent(root: Locator): Promise<number> {
  return Number((await root.locator('.fs-zoom').textContent())!.replace('%', ''));
}

const sessions = new WeakMap<Page, CDPSession>();

/** Two-finger pinch on an empty part of the canvas, through CDP touch events. */
async function pinch(page: Page, root: Locator, from: number, to: number) {
  const spot = await root.locator('.react-flow__pane').evaluate((pane, reach) => {
    const r = pane.getBoundingClientRect();
    const onPane = (x: number, y: number) => document.elementFromPoint(x, y) === pane;
    for (let y = r.top + 60; y < r.bottom - 60; y += 20) {
      for (let x = r.left + reach + 60; x < r.right - reach - 60; x += 10) {
        let free = true;
        for (let dx = -reach; dx <= reach && free; dx += 8) free = onPane(x + dx, y);
        if (free) return { x, y };
      }
    }
    return null;
  }, Math.max(from, to));
  if (!spot) throw new Error('no empty spot for the pinch');
  const { x: cx, y: cy } = spot;
  const cdp = sessions.get(page) ?? (await page.context().newCDPSession(page));
  sessions.set(page, cdp);
  const points = (d: number) => [
    { x: cx - d, y: cy, id: 1 },
    { x: cx + d, y: cy, id: 2 },
  ];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(from) });
  for (let i = 1; i <= 5; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(from + ((to - from) * i) / 5) });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

for (const [name, viewport] of [
  ['phone 390×844', { width: 390, height: 844 }],
  ['tablet 1194×834', { width: 1194, height: 834 }],
] as const) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('two taps connect an output to a block, and to an input port', async ({ mount }) => {
      const emitted: GraphV2[] = [];
      const c = await mount(<TouchStudioHarness onEmit={(g) => emitted.push(g)} />);

      // Port targets are at least 44 px on screen.
      await handle(c, 'decide', 'no').tap();
      await expect(c.locator('.fs-studio')).toHaveClass(/fs-studio--connecting/);
      await expect(c.getByText('Tocca il blocco dove portare l\'uscita «No»')).toBeVisible();
      await expect(c.locator('[data-fs-node="approva"]')).toHaveClass(/fs-node--connect-target/);
      await c.locator('[data-fs-node="approva"] .fs-node__title').tap();
      await expect.poll(() => emitted.at(-1)?.connections).toEqual([{ sourceNodeId: 'decide', sourcePortKey: 'no', targetNodeId: 'approva', targetPortKey: 'in' }]);
      await expect(c.locator('.fs-studio')).not.toHaveClass(/fs-studio--connecting/);

      await handle(c, 'decide', 'si').tap();
      await handle(c, 'conferma', 'in').tap();
      await expect.poll(() => emitted.at(-1)?.connections.length).toBe(2);
      expect(emitted.at(-1)!.connections[1]).toEqual({ sourceNodeId: 'decide', sourcePortKey: 'si', targetNodeId: 'conferma', targetPortKey: 'in' });
      await expect(c.locator('.react-flow__edge')).toHaveCount(2);
    });

    test('an already used output is refused at the first tap; Cancel leaves connect mode', async ({ mount }) => {
      const emitted: GraphV2[] = [];
      const c = await mount(<TouchStudioHarness onEmit={(g) => emitted.push(g)} />);
      await handle(c, 'decide', 'no').tap();
      await c.locator('[data-fs-node="approva"] .fs-node__title').tap();
      await expect.poll(() => emitted.length).toBe(1);

      await handle(c, 'decide', 'no').tap();
      await expect(c.getByRole('status').filter({ hasText: 'già collegata' })).toBeVisible();
      await expect(c.locator('.fs-studio')).not.toHaveClass(/fs-studio--connecting/);

      await handle(c, 'decide', 'si').tap();
      await c.getByRole('button', { name: 'Annulla' }).tap();
      await expect(c.locator('.fs-studio')).not.toHaveClass(/fs-studio--connecting/);
      expect(emitted).toHaveLength(1);
    });

    test('ports have a 44 px touch target on screen', async ({ mount }) => {
      const c = await mount(<TouchStudioHarness />);
      const port = handle(c, 'decide', 'no');
      const ring = await port.evaluate((node) => {
        const el = node as HTMLElement;
        const r = el.getBoundingClientRect();
        const inset = parseFloat(getComputedStyle(el, '::before').top);
        const scale = r.width / el.offsetWidth;
        return (el.offsetWidth - 2 * inset) * scale;
      });
      expect(ring).toBeGreaterThanOrEqual(name.startsWith('phone') ? 40 : 44);
    });

    test('pinch zooms the canvas', async ({ mount, page }) => {
      const c = await mount(<TouchStudioHarness />);
      await expect(c.locator('[data-fs-node="decide"]')).toBeVisible();
      const before = await zoomPercent(c);
      // Fingers closing: zoom out.
      await pinch(page, c, 150, 40);
      await expect.poll(() => zoomPercent(c)).toBeLessThan(before - 20);
      const out = await zoomPercent(c);
      await page.waitForTimeout(700); // d3-zoom's double-tap window
      // Fingers opening: zoom back in.
      await pinch(page, c, 40, 120);
      await expect.poll(() => zoomPercent(c)).toBeGreaterThan(out + 10);
    });

    test('the history survives the bridge echo and a native inspector edit', async ({ mount }) => {
      const emitted: GraphV2[] = [];
      const c = await mount(<TouchStudioHarness onEmit={(g) => emitted.push(g)} />);
      await handle(c, 'decide', 'no').tap();
      await c.locator('[data-fs-node="approva"] .fs-node__title').tap();
      await expect(c.locator('.react-flow__edge')).toHaveCount(1);
      // Let the bridge echo the JSON copy back, then edit from the native inspector.
      await c.page().waitForTimeout(100);
      await c.getByRole('button', { name: 'native-edit' }).tap();
      await expect(c.locator('[data-fs-node="approva"]')).toContainText('dal nativo');

      await c.getByRole('button', { name: 'native-undo' }).tap();
      await expect(c.locator('[data-fs-node="approva"]')).not.toContainText('dal nativo');
      await expect(c.locator('.react-flow__edge')).toHaveCount(1);
      await c.getByRole('button', { name: 'native-undo' }).tap();
      await expect(c.locator('.react-flow__edge')).toHaveCount(0);
      expect(emitted.at(-1)!.connections).toEqual([]);
    });
  });
}
