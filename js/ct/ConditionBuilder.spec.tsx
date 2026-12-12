import { expect, test } from '@playwright/experimental-ct-react';
import type { ConditionGroup } from '../src/types';
import { ConditionBuilderHarness } from './ConditionBuilderHarness';

test('keyboard: Tab to add condition, Enter, pick the field with the arrows', async ({ mount, page }) => {
  const emitted: ConditionGroup[] = [];
  const c = await mount(<ConditionBuilderHarness initial={{ op: 'and', items: [] }} onEmit={(g) => emitted.push(g)} />);

  const add = c.getByRole('button', { name: 'Add condition' });
  for (let i = 0; i < 10 && !(await add.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(add).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(c.getByRole('combobox', { name: 'Search fields' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');

  await expect.poll(() => emitted.at(-1)).toEqual({ op: 'and', items: [{ field: 'giorni', operator: 'eq', value: null }] });
  await expect(c.getByRole('combobox', { name: 'Operator' })).toHaveValue('eq');
});

test('condition builder screenshot', async ({ mount }) => {
  const initial: ConditionGroup = {
    op: 'and',
    items: [
      { field: 'reparto', operator: 'in', value: ['r-1', 'r-2'] },
      { field: 'giorni', operator: 'lte', value: 3 },
      { op: 'or', items: [{ field: 'tipo', operator: 'in', value: ['ferie'] }, { field: 'piva', operator: 'is_false', value: null }] },
    ],
  };
  const c = await mount(<ConditionBuilderHarness initial={initial} />);
  await expect(c).toHaveScreenshot('condition-builder.png');
});
