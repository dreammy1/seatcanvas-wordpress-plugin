import { test, expect } from '@playwright/test';
import { runCLI } from '@wp-playground/cli';

let playground;

test.beforeAll(async () => {
  playground = await runCLI({
    command: 'server',
    mount: [{
      hostPath: process.cwd(),
      vfsPath: '/wordpress/wp-content/plugins/seatcanvas',
    }],
    blueprint: {
      preferredVersions: { php: '8.3', wp: 'latest' },
      login: true,
      steps: [{ step: 'activatePlugin', pluginPath: 'seatcanvas/seatcanvas.php' }],
    },
  });
  if (!playground?.serverUrl) throw new Error('WordPress Playground did not return a server URL.');
}, 180_000);

test.afterAll(async () => {
  if (playground && typeof playground[Symbol.asyncDispose] === 'function') {
    await playground[Symbol.asyncDispose]();
  }
}, 30_000);

test('published buyer shortcode exposes a safe 2D map and progressively loads 3D', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(String(error?.message || error)));
  
  // Obtain a nonce from the authenticated editor, then create and publish a real chart.
  await page.goto(new URL('/wp-admin/admin.php?page=seatcanvas-editor', playground.serverUrl).href);
  await expect(page.locator('#seatcanvas-editor')).toBeVisible({ timeout: 90_000 });
  await page.waitForFunction(() => Boolean(window.SeatCanvasEditorConfig?.apiRoot && window.SeatCanvasEditorConfig?.nonce));

  const published = await page.evaluate(async () => {
    const config = window.SeatCanvasEditorConfig;
    const id = '33333333-3333-4333-8333-333333333333';
    const document = {
      schema_version: 1,
      chart: { title: 'Public Buyer Acceptance Venue', unit: 'px', width: 1600, height: 1000 },
      floors: [{ id: '11111111-1111-4111-8111-111111111111', name: 'Ground floor' }],
      zones: [{ id: '22222222-2222-4222-8222-222222222222', name: 'Main bowl', floor_id: '11111111-1111-4111-8111-111111111111' }],
      sections: [{
        id, name: 'Section A',
        floor_id: '11111111-1111-4111-8111-111111111111',
        zone_id: '22222222-2222-4222-8222-222222222222',
        category_id: 'standard',
        geometry: { x: 120, y: 120, width: 1000, height: 650, rotation: 0 },
      }],
      objects: [
        { id: '44444444-4444-4444-8444-444444444444', type: 'row', label: 'A', seat_ids: ['55555555-5555-4555-8555-555555555551','55555555-5555-4555-8555-555555555552','55555555-5555-4555-8555-555555555553'], section_id: id, floor_id: '11111111-1111-4111-8111-111111111111', zone_id: '22222222-2222-4222-8222-222222222222', geometry: { x: 300, y: 360, width: 620, height: 40 } },
        { id: '55555555-5555-4555-8555-555555555551', type: 'seat', label: '1', seat_number: '1', row_id: '44444444-4444-4444-8444-444444444444', section_id: id, category_id: 'standard', geometry: { x: 320, y: 365, width: 24, height: 24 } },
        { id: '55555555-5555-4555-8555-555555555552', type: 'seat', label: '2', seat_number: '2', row_id: '44444444-4444-4444-8444-444444444444', section_id: id, category_id: 'standard', geometry: { x: 390, y: 365, width: 24, height: 24 } },
        { id: '55555555-5555-4555-8555-555555555553', type: 'seat', label: '3', seat_number: '3', row_id: '44444444-4444-4444-8444-444444444444', section_id: id, category_id: 'standard', geometry: { x: 460, y: 365, width: 24, height: 24 } },
      ],
      metadata: { buyer3DTemplate: 'arena-bowl', categories: [{ id: 'standard', name: 'Standard', color: '#536DFE', buyerPrice: 95, buyerCurrency: 'USD', buyer_visible: true }] },
    };
    const headers = { 'Content-Type': 'application/json', 'X-WP-Nonce': config.nonce };
    const createdResponse = await fetch(config.apiRoot + 'charts', {
      method: 'POST', headers,
      body: JSON.stringify({ title: 'Public Buyer Acceptance Venue', document }),
    });
    const created = await createdResponse.json();
    if (!createdResponse.ok || !created.id) throw new Error(created.message || 'Chart creation failed.');

    const publishResponse = await fetch(config.apiRoot + 'charts/' + created.id + '/publish', {
      method: 'POST', headers, body: JSON.stringify({}),
    });
    const publishResult = await publishResponse.json();
    if (!publishResponse.ok || publishResult.status !== 'published') {
      throw new Error(publishResult.message || 'Chart publication failed.');
    }

    const publicResponse = await fetch(config.apiRoot + 'public/charts/' + created.id);
    const publicPayload = await publicResponse.json();
    if (!publicResponse.ok || !publicPayload.chart || publicPayload.draft) {
      throw new Error('Public chart endpoint did not return the expected published-only projection.');
    }
    if (publicPayload.chart.chart.title !== 'Public Buyer Acceptance Venue') {
      throw new Error('Public chart title did not match the published revision.');
    }
    if (publicPayload.chart.metadata?.buyer3DTemplate !== 'arena-bowl') {
      throw new Error('The public chart projection did not retain the allow-listed buyer 3D template.');
    }

    const pageResponse = await fetch('/wp-json/wp/v2/pages', {
      method: 'POST', headers,
      body: JSON.stringify({
        title: 'SeatCanvas Buyer Acceptance',
        status: 'publish',
        content: '[seatcanvas_buyer chart="' + created.id + '"]',
      }),
    });
    const pagePayload = await pageResponse.json();
    if (!pageResponse.ok || !pagePayload.link) {
      throw new Error(pagePayload.message || 'Could not create a buyer acceptance page.');
    }
    return { chartId: created.id, pageUrl: pagePayload.link, revision: publicPayload.revision, publicPayload };
  });

  // The published page must render the actual shortcode, not a mocked component.
  await page.goto(published.pageUrl);
  const buyer = page.locator('.seatcanvas-buyer[data-chart-id="' + published.chartId + '"]');
  await expect(buyer).toBeVisible({ timeout: 60_000 });
  await expect(buyer.locator('.scb-brand strong')).toHaveText('Public Buyer Acceptance Venue');
  await expect(buyer.locator('[data-sc-mode-status]')).toHaveText('2D map');
  await expect(buyer.locator('.scb-map-controls')).toBeVisible();
  await expect(buyer.locator('[data-sc-map-canvas]')).toBeVisible();
  await expect(buyer.locator('[data-sc-floor] option')).toContainText(['All floors', 'Ground floor']);
  await expect(buyer.locator('[data-sc-zone] option')).toContainText(['All zones', 'Main bowl']);
  await expect(buyer.locator('[data-sc-categories]')).toContainText('Standard');
  await expect(buyer.locator('[data-sc-seat-list]')).toContainText('Section A');
  await expect(buyer.locator('[data-sc-map-zoom-in]')).toBeVisible();
  await expect(buyer.locator('[data-sc-map-zoom-out]')).toBeVisible();
  await expect(buyer.locator('[data-sc-fullscreen]')).toBeVisible();
  await expect(buyer.locator('.scb-muted')).toContainText('Live prices and availability are not connected');

  await buyer.locator('[data-sc-price-filter]').selectOption('standard');
  await buyer.locator('[data-sc-best]').click();
  await expect(buyer.locator('[data-sc-best-status]')).toContainText('2 seats together');
  await expect(buyer.locator('[data-sc-add-suggestion]')).toBeVisible();
  await buyer.locator('[data-sc-cancel]').click();
  await buyer.locator('[data-sc-price-filter]').selectOption('');

  // A real seat must be selectable directly from the 2D map canvas.
  const seatMapBox = await buyer.locator('[data-sc-map-canvas]').boundingBox();
  const mapScale = Math.min((seatMapBox.width - 84) / 1600, (seatMapBox.height - 84) / 1000);
  const mapOffsetX = (seatMapBox.width - 1600 * mapScale) / 2;
  const mapOffsetY = (seatMapBox.height - 1000 * mapScale) / 2;
  await page.mouse.click(
    seatMapBox.x + mapOffsetX + 332 * mapScale,
    seatMapBox.y + mapOffsetY + 377 * mapScale
  );
  await expect(buyer.locator('[data-sc-detail]')).toBeVisible();
  await expect(buyer.locator('[data-sc-detail-seat]')).toHaveText('1');
  await expect(buyer.locator('[data-sc-detail-price]')).toContainText('95.00');
  await buyer.locator('[data-sc-add-seat]').click();
  await expect(buyer.locator('[data-sc-detail]')).toBeHidden();
  await expect(buyer.locator('[data-sc-selected-count]')).toHaveText('1 selected');
  await expect(buyer.locator('[data-sc-selected-list]')).toContainText('Seat 1');

  // The accessible seat list shares the same canonical selection model.
  await buyer.locator('.scb-seat-list-wrap details summary').click();
  await buyer.locator('.scb-seat-list-item').nth(1).click();
  await expect(buyer.locator('[data-sc-detail-seat]')).toHaveText('2');
  await buyer.locator('[data-sc-add-seat]').click();
  await expect(buyer.locator('[data-sc-selected-count]')).toHaveText('2 selected');
  await expect(buyer.locator('[data-sc-selected-list]')).toContainText('Seat 2');

  const mapBox = await buyer.locator('[data-sc-map-canvas]').boundingBox();
  expect(mapBox?.width).toBeGreaterThan(100);
  expect(mapBox?.height).toBeGreaterThan(100);

  // The 3D engine must remain unloaded until the buyer explicitly switches views.
  const initialThreeResources = await page.evaluate(() =>
    performance.getEntriesByType('resource').filter(item => /three\.module\.js/.test(item.name)).length
  );
  expect(initialThreeResources).toBe(0);

  await buyer.locator('[data-sc-view="3d"]').click();
  await expect.poll(async () => {
    const status = await buyer.locator('[data-sc-mode-status]').textContent();
    const fallbackVisible = await buyer.locator('[data-sc-error]').isVisible();
    return status === '3D live venue' || (status === '2D map' && fallbackVisible);
  }, { timeout: 45_000 }).toBe(true);

  const threeDReady = await buyer.locator('[data-sc-mode-status]').textContent() === '3D live venue';
  if (threeDReady) {
    await expect(buyer.locator(".scb-map-controls")).toBeHidden();
    await expect(buyer.locator('[data-sc-3d-view]')).toBeVisible();
    await expect(buyer.locator('.scb-3d-caption')).toContainText('Procedural live 3D view');
    await expect(buyer.locator('[data-sc-zoom-in]')).toBeVisible();
    await expect(buyer.locator('[data-sc-zoom-out]')).toBeVisible();
    await expect.poll(async () => page.evaluate(() =>
      performance.getEntriesByType('resource').filter(item => /three\.module\.js/.test(item.name)).length
    ), { timeout: 30_000 }).toBeGreaterThan(0);
    // Reopen a seat card after adding seats to the preview selection.
    await buyer.locator('.scb-seat-list-item').first().click();
    await buyer.locator('[data-sc-crowd]').click();
    await expect(buyer.locator('[data-sc-crowd]')).toHaveAttribute('aria-pressed','true');
    await buyer.locator('[data-sc-crowd]').click();
    // Eye-level seat view exposes working zoom controls as well as gesture guidance.
    await expect(buyer.locator('[data-sc-view-from-seat]')).toBeVisible();
    await buyer.locator('[data-sc-view-from-seat]').click();
    await expect(buyer.locator('[data-sc-view-here]')).toBeVisible();
    await expect(buyer.locator('.scb-3d-gesture-hint')).toContainText('Pinch to zoom');
    const seatToolbarBox = await buyer.locator('[data-sc-view-here]').boundingBox();
    const zoomOutBox = await buyer.locator('[data-sc-zoom-out]').boundingBox();
    expect(seatToolbarBox).not.toBeNull();
    expect(zoomOutBox).not.toBeNull();
    expect(seatToolbarBox.x + seatToolbarBox.width).toBeLessThanOrEqual(zoomOutBox.x + 1);
    await buyer.locator('[data-sc-zoom-in]').click();
    await buyer.locator('[data-sc-zoom-out]').click();

    const threeDCanvas = buyer.locator('[data-sc-3d-canvas] canvas');
    await expect(threeDCanvas).toHaveAttribute('tabindex', '0');
    await expect(threeDCanvas).toHaveAttribute('aria-label', /arrow keys.*plus and minus.*Home.*Escape/i);
    await threeDCanvas.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Shift+=');
    await page.keyboard.press('-');
    await page.keyboard.press('Escape');
    await expect(buyer.locator('[data-sc-view-here]')).toBeHidden();
    // Escape returns to the overview and closes the seat detail card; reselect a seat before re-entering.
    await buyer.locator('.scb-seat-list-item').first().click();
    await expect(buyer.locator('[data-sc-view-from-seat]')).toBeVisible();

    await buyer.locator('[data-sc-view-from-seat]').click();
    await expect(buyer.locator('[data-sc-view-here]')).toBeVisible();
    // Adjacent-seat navigation keeps the buyer in the eye-level view.
    await buyer.locator('[data-sc-next-seat]').click();
    await expect(buyer.locator('[data-sc-view-here]')).toBeVisible();
    await expect(buyer.locator('[data-sc-view-here]')).toContainText('Seat');
    await buyer.locator('[data-sc-back-view]').click();
    await expect(buyer.locator('[data-sc-view-here]')).toBeHidden();

    await buyer.locator('[data-sc-view="map"]').click();
  } else {
    await expect(buyer.locator('[data-sc-error]')).toContainText('3D is unavailable');
    await expect(buyer.locator('[data-sc-map-view]')).toBeVisible();
  }
  await expect(buyer.locator('[data-sc-mode-status]')).toHaveText('2D map');
  await expect(buyer.locator('.scb-map-controls')).toBeVisible();
  await expect(buyer.locator('[data-sc-map-view]')).toBeVisible();

  expect(pageErrors).toEqual([]);
});
