import { expect, test, type Locator, type Page } from '@playwright/test';

/** Box of a locator once it stops moving (the viewport animates after "Fit view"). */
async function settledBox(locator: Locator) {
  let previous = '';
  for (let i = 0; i < 20; i++) {
    const box = await locator.boundingBox();
    const now = JSON.stringify(box);
    if (box && now === previous) return box;
    previous = now;
    await locator.page().waitForTimeout(100);
  }
  throw new Error('element never settled');
}

/** Drags from an output handle to an input handle, like a user wiring two blocks. */
async function wire(page: Page, from: Locator, to: Locator) {
  const a = await settledBox(from);
  const b = await settledBox(to);
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
}

const handle = (page: Page, node: string, port: string) => page.locator(`${node} .react-flow__handle[data-handleid="${port}"]`);

test('author, publish, dry-run, inspect a run, retry', async ({ page }) => {
  await page.goto('/demo?definition=rimborsi');
  await expect(page.getByTestId('draft-version')).toHaveText('1');

  await page.getByRole('searchbox', { name: 'Search blocks' }).fill('notify');
  await page.getByRole('button', { name: 'Notify' }).press('Enter');
  const added = '[data-fs-node^="demo.notify-"]';
  await expect(page.locator(added)).toHaveCount(1);
  await page.getByRole('button', { name: 'Fit view' }).click();
  await wire(page, handle(page, '[data-fs-node="decide"]', 'si'), handle(page, added, 'in'));
  await expect(page.locator('.react-flow__edge')).toHaveCount(2);

  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByTestId('draft-version')).toHaveText('2');
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByTestId('published-version')).toHaveText('2');

  await page.getByRole('button', { name: 'Dry run' }).click();
  await expect(page.locator('[data-fs-status="succeeded"]')).toHaveCount(3);

  await page.goto('/demo?run=seeded-failed');
  await expect(page.locator('[data-fs-node="notify"]')).toHaveAttribute('data-fs-status', 'failed');
  await expect(page.locator('[data-fs-step="notify"]')).toContainText('Notification channel down');
  await page.getByRole('button', { name: 'Retry from here' }).click();
  await expect(page.getByTestId('retry-run-id')).not.toBeEmpty();
});

test('a stale draft shows the conflict', async ({ page, request }) => {
  await page.goto('/demo?definition=conflitto');
  await expect(page.getByTestId('draft-version')).toHaveText('1');

  // Someone else saves first.
  const current = await (await request.get('/flow-studio/api/definitions/conflitto')).json();
  const graph = { ...current.definition.graph, metadata: { editedBy: 'someone else' } };
  const put = await request.put('/flow-studio/api/definitions/conflitto/draft', { data: { graph, baseChecksum: current.definition.checksum } });
  expect(put.status()).toBe(200);

  await page.getByRole('button', { name: 'Auto-layout' }).click();
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByTestId('save-error')).toContainText('checksum_superato');
});

test('app read-only view, top to bottom', async ({ page }) => {
  await page.goto('/demo?definition=rimborsi&readOnly=1&orientation=TB');
  await expect(page.locator('[data-fs-node="decide"]')).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Blocks' })).toHaveCount(0);
  await expect(page.locator('.fs-root')).toHaveAttribute('data-fs-orientation', 'TB');
  await expect(page.getByText('Read only').first()).toBeVisible();
});
