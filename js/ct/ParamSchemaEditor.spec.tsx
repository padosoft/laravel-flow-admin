import { expect, test } from '@playwright/experimental-ct-react';
import type { GraphV2, ParamField } from '../src/types';
import { ParamSchemaHarness, ProceduresStudioHarness } from './ParamSchemaHarness';

test.use({ viewport: { width: 900, height: 900 } });

test('keyboard only: add fields, generated names, reorder with focus kept, maximum reached', async ({ mount, page }) => {
  const emitted: ParamField[][] = [];
  const c = await mount(<ParamSchemaHarness onEmit={(f) => emitted.push(f)} />);

  await c.getByRole('button', { name: /Aggiungi un campo/ }).focus();
  await page.keyboard.press('Enter');
  await expect(c.locator('[data-fs-param-row="0"]').getByLabel('Etichetta')).toBeFocused();
  await page.keyboard.type('Giorno di inizio');
  await expect(c.locator('[data-fs-param-row="0"]').getByLabel('Nome interno')).toHaveValue('giorno_di_inizio');

  await c.getByRole('button', { name: /Aggiungi un campo/ }).click();
  await page.keyboard.type('Città');
  await expect.poll(() => emitted.at(-1)?.map((f) => f.key)).toEqual(['giorno_di_inizio', 'citta']);

  await c.getByRole('button', { name: 'Sposta «Città» su' }).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => emitted.at(-1)?.map((f) => f.key)).toEqual(['citta', 'giorno_di_inizio']);
  await expect(c.getByRole('button', { name: 'Sposta «Città» giù' })).toBeFocused();
  await expect(c.getByText('«Città» spostato in posizione 1')).toBeAttached();

  await c.getByRole('button', { name: /Aggiungi un campo/ }).click();
  await expect(c.getByRole('button', { name: /Aggiungi un campo/ })).toBeDisabled();
  await expect(c.getByText('Al massimo 3 campi')).toBeVisible();
  // The empty third row is flagged until it gets a label.
  await expect(c.locator('[data-fs-param-row="2"]').getByLabel('Etichetta')).toHaveAttribute('aria-invalid', 'true');
});

test('AI output schema: rows as in the mockup, closed JSON Schema', async ({ mount, page }) => {
  let schema: unknown;
  const c = await mount(<ParamSchemaHarness variant="output" onEmit={(_, s) => (schema = s)} />);

  await c.getByRole('button', { name: /Aggiungi un campo/ }).click();
  await page.keyboard.type('gravità');
  await c.locator('[data-fs-param-row="0"]').getByLabel('Tipo').selectOption({ label: 'Scelta' });
  const option = c.locator('[data-fs-param-row="0"]').getByLabel('Nuova scelta');
  for (const v of ['Bassa', 'Media', 'Alta']) {
    await option.fill(v);
    await option.press('Enter');
  }
  await c.locator('[data-fs-param-row="0"]').getByLabel('Descrizione').fill('Quanto è grave');
  await expect.poll(() => schema).toEqual({ type: 'object', properties: { gravita: { type: 'string', enum: ['Bassa', 'Media', 'Alta'], description: 'Quanto è grave' } } });
  await expect(c).toHaveScreenshot('ai-output-schema.png');
});

test('procedures palette: sections in order, New badges, terminal block, schema editor in the inspector', async ({ mount }) => {
  const emitted: GraphV2[] = [];
  const c = await mount(<ProceduresStudioHarness onEmit={(g) => emitted.push(g)} />);

  await expect(c.locator('.fs-palette__title')).toHaveText(['Quando', 'Se', 'AI', 'Azioni', 'Risposta']);
  await expect(c.getByRole('button', { name: 'Su richiesta Nuovo' })).toBeVisible();
  await expect(c.locator('.fs-palette .fs-entry-badge')).toHaveCount(6);
  for (const icon of ['request', 'schedule', 'analyze', 'table', 'export', 'response']) {
    await expect(c.locator(`.fs-palette [data-fs-icon="${icon}"] svg path`)).toHaveCount(1);
  }
  await expect(c.locator('[data-fs-node="respond"]')).toHaveClass(/fs-node--terminal/);
  await expect(c.locator('[data-fs-node="when"]')).toHaveClass(/fs-node--entry/);
  await expect(c.locator('[data-fs-node="analyze"] .fs-entry-badge')).toHaveText('Nuovo');

  await c.locator('[data-fs-node="analyze"]').click();
  const editor = c.getByRole('group', { name: 'Dati che restituisce (schema)' });
  await editor.getByRole('button', { name: /Aggiungi un campo/ }).click();
  await editor.getByRole('textbox', { name: 'Nome', exact: true }).fill('causa');
  await editor.getByRole('textbox', { name: 'Descrizione', exact: true }).fill('Causa probabile');
  await expect
    .poll(() => emitted.at(-1)?.nodes.find((n) => n.id === 'analyze')?.config.schema)
    .toEqual({ type: 'object', properties: { causa: { type: 'string', description: 'Causa probabile' } } });
  await expect(c).toHaveScreenshot('procedures-studio.png');
});
