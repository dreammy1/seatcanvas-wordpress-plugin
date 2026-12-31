import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../assets/admin/latepoint-setup.js', import.meta.url));
test('per-target pricing survives switching and excludes unselected targets', async ({ page }) => {
  await page.setContent(
    '<form id="sc-lp-form">' +
    '<input type="checkbox" name="target_ids[]" value="1">' +
    '<input type="checkbox" name="target_ids[]" value="2">' +
    '<input type="radio" name="chart_id" value="9" checked>' +
    '<div id="sc-lp-target-tabs"></div><div id="sc-lp-price-panels"></div></form>' +
    '<script type="application/json" id="sc-lp-data">{"targets":{"1":"Morning","2":"Evening"},"charts":{"9":{"categories":{"vip":"VIP","std":"Standard"}}},"old":{},"oldChart":""}</script>'
  );
  await page.addScriptTag({ path: script });
  await page.locator('[name="target_ids[]"][value="1"]').check();
  await page.getByRole('button', { name: 'Add price row' }).click();
  await page.getByLabel('VIP', { exact: true }).check();
  await page.locator('input[name="pricing[1][rows][0][amount]"]').fill('12.50');
  await page.locator('[name="target_ids[]"][value="2"]').check();
  await page.getByRole('button', { name: 'Evening' }).click();
  await expect(page.getByText('Evening', { exact: true }).last()).toBeVisible();
  await page.getByRole('button', { name: 'Morning' }).click();
  await expect(page.locator('input[name="pricing[1][rows][0][amount]"]')).toHaveValue('12.50');
  await page.locator('[name="target_ids[]"][value="2"]').uncheck();
  const fields = await page.locator('form').evaluate(form => [...new FormData(form).keys()]);
  expect(fields).toContain('pricing[1][rows][0][categories][]');
  expect(fields.some(key => key.startsWith('pricing[2]'))).toBe(false);
});
