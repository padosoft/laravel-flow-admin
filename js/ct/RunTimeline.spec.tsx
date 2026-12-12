import { expect, test } from '@playwright/experimental-ct-react';
import { RunDetailHarness } from './RunDetailHarness';

test.use({ viewport: { width: 1440, height: 900 } });

test('retry buttons call back with the node id', async ({ mount }) => {
  const calls: (string | undefined)[] = [];
  const c = await mount(<RunDetailHarness onRetry={(id) => calls.push(id ?? 'all')} />);
  await c.getByRole('button', { name: 'Riprova da qui' }).click();
  await c.getByRole('button', { name: 'Riprova tutto' }).click();
  expect(calls).toEqual(['avvisa', 'all']);
});

test('run detail matches the mockup', async ({ mount }) => {
  const c = await mount(<RunDetailHarness onRetry={() => undefined} onRerunNode={() => undefined} />);
  await expect(c.locator('[data-fs-node="conferma"]')).toHaveAttribute('data-fs-status', 'not_reached');
  await expect(c).toHaveScreenshot('run-detail.png');
});
