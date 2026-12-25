import { test, expect } from '@playwright/test';
import { runCLI } from '@wp-playground/cli';

let playground;

test.beforeAll(async () => {
  playground = await runCLI({
    command: 'server',
    mount: [
      {
        hostPath: process.cwd(),
        vfsPath: '/wordpress/wp-content/plugins/seatcanvas',
      },
    ],
    blueprint: {
      preferredVersions: {
        php: '8.3',
        wp: 'latest',
      },
      login: true,
      steps: [
        {
          step: 'activatePlugin',
          pluginPath: 'seatcanvas/seatcanvas.php',
        },
      ],
    },
  });

  if (!playground?.serverUrl) {
    throw new Error('WordPress Playground did not return a server URL.');
  }
}, 180_000);

test.afterAll(async () => {
  if (playground && typeof playground[Symbol.asyncDispose] === 'function') {
    await playground[Symbol.asyncDispose]();
  }
}, 30_000);

async function getDraftDocument(page, chartId) {
  return page.evaluate(async (id) => {
    const config = window.SeatCanvasEditorConfig;
    const response = await fetch(config.apiRoot + 'charts/' + id, {
      headers: { 'X-WP-Nonce': config.nonce },
    });
    const payload = await response.json();

    if (!response.ok || !payload.draft?.document) {
      throw new Error(payload.message || 'Could not read the saved chart draft.');
    }

    return payload.draft.document;
  }, chartId);
}

async function readCanvasMapping(page) {
  return page.locator('#sc-canvas').evaluate((canvas) => {
    const rect = canvas.getBoundingClientRect();
    const chartWidth = 1600;
    const chartHeight = 1000;
    const scale = Math.min((rect.width - 70) / chartWidth, (rect.height - 70) / chartHeight);

    return {
      left: rect.left,
      top: rect.top,
      scale,
      offsetX: (rect.width - chartWidth * scale) / 2,
      offsetY: (rect.height - chartHeight * scale) / 2,
    };
  });
}

async function readTransformHandle(page, objectId, handleId) {
  return page.evaluate(([id, key]) => window.__SEATCANVAS_E2E_API__?.getTransformHandle(id, key) || null, [objectId, handleId]);
}

async function waitForCanvasLayout(page) {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

function chartPoint(mapping, x, y) {
  return {
    x: mapping.left + mapping.offsetX + x * mapping.scale,
    y: mapping.top + mapping.offsetY + y * mapping.scale,
  };
}

test('WordPress editor supports section movement, row creation and Structure selection sync', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1600, height: 1200 });
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(String(error?.message || error) + '\\n' + String(error?.stack || '')));
  await page.addInitScript(() => { window.__SEATCANVAS_E2E__ = true; });

  const editorUrl = new URL('/wp-admin/admin.php?page=seatcanvas-editor', playground.serverUrl);
  await page.goto(editorUrl.href);
  await expect(page.locator('#seatcanvas-editor')).toBeVisible({ timeout: 90_000 });
  await expect(page.locator('#sc-canvas')).toBeVisible();
  await page.waitForFunction(() => Boolean(window.SeatCanvasEditorConfig?.apiRoot && window.SeatCanvasEditorConfig?.nonce));

  const chartId = await page.evaluate(async () => {
    const config = window.SeatCanvasEditorConfig;
    const chartDocument = {
      schema_version: 1,
      chart: {
        title: 'SC-11 Browser Acceptance',
        unit: 'px',
        width: 1600,
        height: 1000,
      },
      floors: [
        { id: '11111111-1111-4111-8111-111111111111', name: 'Ground floor' },
      ],
      zones: [
        {
          id: '22222222-2222-4222-8222-222222222222',
          name: 'Main bowl',
          floor_id: '11111111-1111-4111-8111-111111111111',
        },
      ],
      sections: [
        {
          id: '33333333-3333-4333-8333-333333333333',
          name: 'Section A',
          floor_id: '11111111-1111-4111-8111-111111111111',
          zone_id: '22222222-2222-4222-8222-222222222222',
          geometry: { x: 100, y: 100, width: 1100, height: 700, rotation: 0 },
        },
      ],
      objects: [],
      metadata: {},
    };

    const response = await fetch(config.apiRoot + 'charts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-WP-Nonce': config.nonce,
      },
      body: JSON.stringify({ title: 'SC-11 Browser Acceptance', document: chartDocument }),
    });
    const payload = await response.json();

    if (!response.ok || !payload.id) {
      throw new Error(payload.message || 'Could not create the browser-test chart.');
    }

    return payload.id;
  });

  const chartUrl = new URL('/wp-admin/admin.php?page=seatcanvas-editor&chart_id=' + chartId, playground.serverUrl);
  await page.goto(chartUrl.href);
  await expect(page.locator('#sc-save-state')).toContainText('Draft loaded', { timeout: 60_000 });
  await expect(page.locator('#sc-floor-tabs button')).toHaveCount(1);
  await waitForCanvasLayout(page);
  let mapping = await readCanvasMapping(page);

  // Select the seeded section with a real canvas pointer event.
  const sectionCenter = chartPoint(mapping, 650, 150);
  await page.mouse.click(sectionCenter.x, sectionCenter.y);
  await expect(page.locator('#sc-selection-type')).toHaveText('Section');

  // Re-read the canvas transform after the inspector expands for the section.
  await waitForCanvasLayout(page);
  mapping = await readCanvasMapping(page);

  // Drag the section to exercise SC-09 move/pointer lifecycle and autosave.
  const sectionDragStart = chartPoint(mapping, 650, 250);
  const sectionDestination = chartPoint(mapping, 690, 270);
  await page.mouse.move(sectionDragStart.x, sectionDragStart.y);
  await page.mouse.down();
  await page.mouse.move(sectionDestination.x, sectionDestination.y, { steps: 5 });
  await page.mouse.up();

  await expect.poll(async () => {
    const document = await getDraftDocument(page, chartId);
    return document.sections[0].geometry.x;
  }, { timeout: 30_000, intervals: [500, 1000, 1500] }).toBeGreaterThan(100);

  // Resize the selected section from its northeast corner, preserving the opposite corner.
  await waitForCanvasLayout(page);
  mapping = await readCanvasMapping(page);
  let beforeResize = (await getDraftDocument(page, chartId)).sections[0].geometry;
  const northeast = await readTransformHandle(page, '33333333-3333-4333-8333-333333333333', 'ne');
  expect(northeast).toBeTruthy();
  expect(northeast.clientX).toBeGreaterThan(0);
  expect(northeast.clientX).toBeLessThan(1600);
  expect(northeast.clientY).toBeGreaterThan(0);
  expect(northeast.clientY).toBeLessThan(1200);
  const largerCorner = { x: northeast.clientX + 36, y: northeast.clientY - 18 };
  await page.mouse.move(northeast.clientX, northeast.clientY);
  await page.mouse.down();
  const resizeState = await page.evaluate(() => window.__SEATCANVAS_E2E_API__?.getInteractionState() || null);
  expect(resizeState).toMatchObject({
    selected: '33333333-3333-4333-8333-333333333333',
    dragMode: 'resize',
    dragId: '33333333-3333-4333-8333-333333333333',
    handle: 'ne',
  });
  await page.mouse.move(largerCorner.x, largerCorner.y, { steps: 6 });
  await waitForCanvasLayout(page);
  const resizedState = await page.evaluate(() => window.__SEATCANVAS_E2E_API__?.getInteractionState() || null);
  expect(resizedState).toMatchObject({
    selected: '33333333-3333-4333-8333-333333333333',
    dragMode: 'resize',
    dragId: '33333333-3333-4333-8333-333333333333',
    handle: 'ne',
  });
  expect(resizedState.geometry.width).toBeGreaterThan(beforeResize.width);
  expect(pageErrors.filter((error) => error.includes('seatcanvas-editor.js'))).toEqual([]);
  await page.mouse.up();
  await expect.poll(async () => {
    const geometry = (await getDraftDocument(page, chartId)).sections[0].geometry;
    return geometry.width;
  }, { timeout: 30_000, intervals: [500, 1000, 1500] }).toBeGreaterThan(beforeResize.width);

  // Edge handles must resize a single axis without shifting the opposite edge.
  await waitForCanvasLayout(page);
  mapping = await readCanvasMapping(page);
  beforeResize = (await getDraftDocument(page, chartId)).sections[0].geometry;
  const northEdge = await readTransformHandle(page, '33333333-3333-4333-8333-333333333333', 'n');
  expect(northEdge).toBeTruthy();
  expect(northEdge.clientX).toBeGreaterThan(0);
  expect(northEdge.clientX).toBeLessThan(1600);
  expect(northEdge.clientY).toBeGreaterThan(0);
  expect(northEdge.clientY).toBeLessThan(1200);
  const northTarget = { x: northEdge.clientX, y: northEdge.clientY - 18 };
  await page.mouse.move(northEdge.clientX, northEdge.clientY);
  await page.mouse.down();
  await page.mouse.move(northTarget.x, northTarget.y, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => {
    const geometry = (await getDraftDocument(page, chartId)).sections[0].geometry;
    return geometry.y;
  }, { timeout: 30_000, intervals: [500, 1000, 1500] }).toBeLessThan(beforeResize.y);

  // Draw a linked row inside the moved section using canvas drag, not a test-only helper.
  await page.locator('.sc-tool[data-tool="row"]').click();
  await waitForCanvasLayout(page);
  const rowMapping = await readCanvasMapping(page);
  const rowStart = chartPoint(rowMapping, 300, 220);
  const rowEnd = chartPoint(rowMapping, 700, 220);
  await page.mouse.move(rowStart.x, rowStart.y);
  await page.mouse.down();
  await page.mouse.move(rowEnd.x, rowEnd.y, { steps: 6 });
  await page.mouse.up();

  await expect(page.locator('#sc-selection-type')).toHaveText('row');

  await expect.poll(async () => {
    const document = await getDraftDocument(page, chartId);
    return document.objects.filter((item) => item.type === 'row').length;
  }, { timeout: 30_000, intervals: [500, 1000, 1500] }).toBe(1);

  const savedDocument = await getDraftDocument(page, chartId);
  const row = savedDocument.objects.find((item) => item.type === 'row');
  expect(row).toBeTruthy();
  expect(row.seat_ids.length).toBeGreaterThan(2);

  // Switch to individual-seat selection and select a generated child seat.
  await page.locator('.sc-tool[data-tool="seat_select"]').click();
  await waitForCanvasLayout(page);
  const seatMapping = await readCanvasMapping(page);
  const firstSeat = savedDocument.objects.find((item) => item.id === row.seat_ids[0]);
  expect(firstSeat).toBeTruthy();
  const seatGeometry = firstSeat.geometry || {};
  const firstSeatCenter = chartPoint(
    seatMapping,
    Number(seatGeometry.x) + (Number(seatGeometry.width) || 0) / 2,
    Number(seatGeometry.y) + (Number(seatGeometry.height) || 0) / 2,
  );
  await page.mouse.click(firstSeatCenter.x, firstSeatCenter.y);
  await expect(page.locator('#sc-selection-type')).toHaveText('seat');

  // Open the canonical tree and verify it reflects persisted linked seat IDs exactly once.
  await page.locator('#sc-structure-toggle').click();
  const panel = page.locator('#sc-structure-panel');
  await expect(panel).toBeVisible();
  await expect(panel.locator('.sc-structure-item').filter({ hasText: 'Ground floor' })).toBeVisible();
  await expect(panel.locator('.sc-structure-item').filter({ hasText: 'Main bowl' })).toBeVisible();
  await expect(panel.locator('.sc-structure-item').filter({ hasText: 'Section A' })).toBeVisible();

  const rowNode = panel.locator('[data-structure-id="' + row.id + '"]');
  await expect(rowNode).toBeVisible();
  await expect(rowNode).toHaveAttribute('aria-selected', 'false');

  const selectedSeatId = row.seat_ids[0];
  const selectedSeatNode = panel.locator('[data-structure-id="' + selectedSeatId + '"]');
  await expect(selectedSeatNode).toBeVisible();
  await expect(selectedSeatNode).toHaveAttribute('aria-selected', 'true');

  const rowChildIds = await rowNode.evaluate((node) => {
    const list = node.closest('li')?.querySelector(':scope > ul[role="group"]');
    return list
      ? Array.from(list.querySelectorAll(':scope > li [data-structure-id]')).map((child) => child.dataset.structureId)
      : [];
  });
  expect(rowChildIds).toEqual(row.seat_ids);

  const displayedSeatIds = await panel.locator('[data-structure-id]').evaluateAll((nodes) =>
    nodes.map((node) => node.dataset.structureId).filter((id) => id && id.length > 0)
  );
  for (const seatId of row.seat_ids) {
    expect(displayedSeatIds.filter((id) => id === seatId)).toHaveLength(1);
  }

  // The Structure tree uses one tab stop and supports the expected keyboard tree pattern.
  await expect(panel.locator('[role="treeitem"][tabindex="0"]')).toHaveCount(1);
  await expect(selectedSeatNode).toBeFocused();
  await selectedSeatNode.press('ArrowUp');
  await expect(rowNode).toBeFocused();
  await rowNode.press('ArrowDown');
  await expect(selectedSeatNode).toBeFocused();
  await selectedSeatNode.press('ArrowUp');
  await expect(rowNode).toBeFocused();

  // Left collapses the row; Left again moves to its parent section.
  await rowNode.press('ArrowLeft');
  await expect(rowNode).toHaveAttribute('aria-expanded', 'false');
  await expect(selectedSeatNode).toBeHidden();
  await rowNode.press('ArrowLeft');
  const sectionNode = panel.locator('[data-structure-id="33333333-3333-4333-8333-333333333333"]');
  await expect(sectionNode).toBeFocused();

  // Right moves into the expanded section, expands the collapsed row, then enters its first seat.
  await sectionNode.press('ArrowRight');
  await expect(rowNode).toBeFocused();
  await rowNode.press('ArrowRight');
  await expect(rowNode).toHaveAttribute('aria-expanded', 'true');
  await rowNode.press('ArrowRight');
  await expect(selectedSeatNode).toBeFocused();
  await selectedSeatNode.press('Space');
  await expect(page.locator('#sc-selection-type')).toHaveText('seat');

  // Home and End move to the first and last visible tree items.
  await page.keyboard.press('Home');
  await expect(panel.locator('[role="treeitem"]').first()).toBeFocused();
  await page.keyboard.press('End');
  await expect(panel.locator('[role="treeitem"]').last()).toBeFocused();

  // Enter activates a focused row through the same selection path as a click.
  await rowNode.focus();
  await rowNode.press('Enter');
  await expect(rowNode).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#sc-selection-type')).toHaveText('row');

  // Selecting a tree row must select the same canonical object in the canvas inspector.
  await rowNode.click();
  await expect(rowNode).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#sc-selection-type')).toHaveText('row');

  // Duplicate and delete controls must remain operable for a single selected linked row.
  await expect(page.locator('#sc-duplicate')).toBeEnabled();
  await expect(page.locator('#sc-delete')).toBeEnabled();
  const originalSeatIds = row.seat_ids.slice();
  await page.locator('#sc-duplicate').click();
  await expect.poll(async () => {
    const document = await getDraftDocument(page, chartId);
    return document.objects.filter((item) => item.type === 'row').length;
  }, { timeout: 30_000, intervals: [500, 1000, 1500] }).toBe(2);
  let afterDuplicate = await getDraftDocument(page, chartId);
  const duplicateRow = afterDuplicate.objects.find((item) => item.type === 'row' && item.id !== row.id);
  expect(duplicateRow).toBeTruthy();
  expect(duplicateRow.seat_ids).toHaveLength(originalSeatIds.length);
  expect(duplicateRow.seat_ids.some((id) => originalSeatIds.includes(id))).toBe(false);

  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('#sc-delete').click();
  await expect.poll(async () => {
    const document = await getDraftDocument(page, chartId);
    return document.objects.filter((item) => item.type === 'row').length;
  }, { timeout: 30_000, intervals: [500, 1000, 1500] }).toBe(1);

  // Deleting a selected duplicate should keep the remaining sibling row visible in its section.
  await expect(rowNode).toBeVisible();
  await expect(rowNode).toHaveAttribute('aria-selected', 'true');

  // Deleting the original row leaves the section empty so its automatic fill action can be exercised.
  await rowNode.click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.locator('#sc-delete').click();
  await expect.poll(async () => {
    const document = await getDraftDocument(page, chartId);
    return document.objects.filter((item) => item.type === 'row').length;
  }, { timeout: 30_000, intervals: [500, 1000, 1500] }).toBe(0);
  await sectionNode.click();
  await expect(page.locator('#sc-selection-type')).toHaveText('Section');
  await page.locator('#sc-inspector-fields button').filter({ hasText: 'Fill / plan seats' }).click();
  const fillDialog = page.locator('#sc-fill-dialog');
  await expect(fillDialog).toBeVisible();
  await expect(page.locator('#sc-fill-submit')).toBeEnabled();
  await page.locator('#sc-fill-submit').click();
  await expect(fillDialog).toBeHidden();
  await expect.poll(async () => {
    const document = await getDraftDocument(page, chartId);
    return document.objects.filter((item) => item.type === 'row').length;
  }, { timeout: 30_000, intervals: [500, 1000, 1500] }).toBeGreaterThan(0);
  const filledDocument = await getDraftDocument(page, chartId);
  const generatedRows = filledDocument.objects.filter((item) => item.type === 'row');
  expect(generatedRows.every((item) => item.seat_ids.length >= 2)).toBe(true);
  expect(pageErrors.filter((error) => error.includes('seatcanvas-editor.js'))).toEqual([]);

  // The editor exposes a private buyer preview for the current draft, with 2D and 3D modes.
  await expect(page.locator('#sc-preview-open')).toBeVisible();
  await expect(page.locator('#sc-preview-2d-launch')).toBeVisible();
  await expect(page.locator('#sc-preview-3d-launch')).toBeVisible();
  await page.locator('#sc-preview-2d-launch').click();
  await expect(page.locator('#sc-studio-view')).toBeHidden();
  await page.locator('#sc-preview-open').click();
  const preview = page.locator('#sc-preview-dialog');
  await expect(preview).toBeVisible();
  await expect(page.locator('#sc-preview-canvas')).toBeVisible();
  await expect(page.locator('#sc-preview-status')).toContainText('2D buyer map');
  await page.locator('#sc-preview-mode-3d').click();
  await expect.poll(async () => page.locator('#sc-preview-status').textContent(), { timeout: 30_000 }).toMatch(/3D venue|3D preview is unavailable/);
  await page.locator('#sc-preview-mode-2d').click();
  await expect(page.locator('#sc-preview-canvas')).toBeVisible();
  await page.locator('#sc-preview-close').click();
  await expect(preview).toBeHidden();

  // Check the panel remains available at tablet and phone breakpoints.
  await page.setViewportSize({ width: 900, height: 900 });
  await expect(panel).toBeVisible();
  await expect(page.locator('#sc-canvas')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(panel).toBeVisible();
  await expect(page.locator('#sc-canvas')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(page.locator('#sc-structure-toggle')).toHaveAttribute('aria-expanded', 'false');
});
test('Validation details survive a saved chart round trip', async ({ page }) => {
  const editorUrl = new URL('/wp-admin/admin.php?page=seatcanvas-editor', playground.serverUrl);
  await page.goto(editorUrl.href);
  await expect(page.locator('#seatcanvas-editor')).toBeVisible({ timeout: 90_000 });
  await page.waitForFunction(() => Boolean(window.SeatCanvasEditorConfig?.nonce));
  const chartId = await page.evaluate(async () => {
    const { apiRoot, nonce } = window.SeatCanvasEditorConfig;
    const document = {
      schema_version: 1,
      chart: { title: 'Validation round trip', unit: 'px', width: 1600, height: 1000 },
      floors: [{ id: '11111111-1111-4111-8111-111111111111', name: 'Ground' }],
      zones: [],
      sections: [{ id: '33333333-3333-4333-8333-333333333333', name: 'Main', floor_id: '11111111-1111-4111-8111-111111111111', geometry: { x: 100, y: 100, width: 400, height: 300 } }],
      objects: [], metadata: {}, pluginExtensions: { seatAttributes: {}, sections3D: [] },
    };
    const response = await fetch(apiRoot + 'charts', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': nonce },
      body: JSON.stringify({ title: 'Validation round trip', document }),
    });
    const created = await response.json();
    if (!response.ok || !created.id) throw new Error(created.message || 'Chart creation failed');
    const saved = await fetch(apiRoot + 'charts/' + created.id, { headers: { 'X-WP-Nonce': nonce } });
    const result = await saved.json();
    if (!saved.ok || Array.isArray(result.draft.document.metadata) || Array.isArray(result.draft.document.pluginExtensions.seatAttributes)) {
      throw new Error('Object fields did not survive the REST round trip');
    }
    return created.id;
  });
  editorUrl.searchParams.set('chart_id', String(chartId));
  await page.goto(editorUrl.href);
  await expect(page.locator('#sc-save-state')).toContainText('Draft loaded', { timeout: 60_000 });
  const chip = page.locator('#sc-validation-chip');
  await expect(chip).toHaveText('Valid');
  await chip.click();
  await expect(page.locator('#sc-validation-panel')).toBeVisible();
  await expect(page.locator('#sc-validation-list')).toContainText('No validation issues found.');
  await page.keyboard.press('Escape');
  await expect(page.locator('#sc-validation-panel')).toBeHidden();
  await expect(chip).toBeFocused();
  await page.locator('#sc-preview-3d-launch').click();
  await expect(page.locator('#sc-studio-canvas canvas')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#sc-studio-inspector')).toBeVisible();
  await page.locator('#sc-studio-in').click();
  await page.locator('#sc-studio-out').click();
  await page.locator('#sc-studio-reset').click();
  await page.locator('#sc-studio-return').click();
  await expect(page.locator('#sc-studio-view')).toBeHidden();
  await page.locator('#sc-preview-open').click();
  await page.locator('#sc-preview-mode-3d').click();
  await expect(page.locator('#sc-preview-3d-canvas canvas')).toBeVisible({ timeout: 30_000 });
  await page.locator('#sc-preview-zoom-in').click();
  await page.locator('#sc-preview-zoom-out').click();
  await page.locator('#sc-preview-reset').click();
  await page.locator('#sc-preview-close').click();
  await expect(page.locator('#sc-preview-dialog')).toBeHidden();
});

test('Arena template persists and opens in the inline 3D studio', async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => { window.__SEATCANVAS_E2E__ = true; });
  await page.setViewportSize({ width: 1600, height: 1000 });
  const editorUrl = new URL('/wp-admin/admin.php?page=seatcanvas-editor', playground.serverUrl);
  await page.goto(editorUrl.href);
  await page.waitForFunction(() => Boolean(window.SeatCanvasTemplates && window.SeatCanvasEditorConfig?.nonce));
  const chartId = await page.evaluate(async () => {
    const { apiRoot, nonce } = window.SeatCanvasEditorConfig;
    const document = window.SeatCanvasTemplates.buildTemplate('arena-bowl', { title: 'Hockey Arena acceptance' });
    const image = window.document.createElement('canvas');
    image.width=256;image.height=128;
    const ctx=image.getContext('2d');ctx.fillStyle='#334155';ctx.fillRect(0,0,256,128);
    ctx.fillStyle='#dbeafe';ctx.fillRect(32,32,192,48);
    const url=image.toDataURL('image/png');
    document.metadata.currency='USD';
    document.metadata.categories.forEach(c=>c.price=95);
    document.metadata.panoramas=[{scope:'venue',id:'venue',attachmentId:1,previewUrl:url,viewFromSeatUrl:url}];
    const response = await fetch(apiRoot + 'charts', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': nonce },
      body: JSON.stringify({ title: 'Hockey Arena acceptance', document })
    });
    const result = await response.json();
    if (!response.ok || !result.id) throw new Error(result.message || 'Arena creation failed');
    return result.id;
  });
  editorUrl.searchParams.set('chart_id', String(chartId));
  await page.goto(editorUrl.href);
  await expect(page.locator('#sc-save-state')).toContainText('Draft loaded', { timeout: 60_000 });
  await page.locator('#sc-preview-3d-launch').click();
  await expect(page.locator('#sc-studio-canvas canvas')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('#sc-studio-seats')).not.toHaveText('0');
  await expect(page.locator('#sc-studio-sections')).toHaveText('36');
  await page.screenshot({ path: 'test-results/arena-studio-reference.png' });
  await page.locator('#sc-studio-detail').click();
  await page.waitForTimeout(700);
  await expect(page.locator('#sc-studio-canvas canvas')).toBeVisible();
  await page.screenshot({ path: 'test-results/arena-row-detail.png' });
  await page.locator('#sc-studio-return').click();
  await expect(page.locator('#sc-studio-view')).toBeHidden();
  await page.locator('#sc-preview-open').click();
  await expect(page.locator('#sc-preview-status')).toContainText('2D buyer map', { timeout: 60_000 });
  const target = await page.evaluate(() => {
    const doc = window.SeatCanvasTemplates.buildTemplate('arena-bowl');
    const seat = doc.objects.find(o => o.type === 'seat');
    const canvas = document.querySelector('#sc-preview-canvas').getBoundingClientRect();
    const scale = Math.min((canvas.width - 84) / doc.chart.width, (canvas.height - 84) / doc.chart.height);
    return {x: canvas.x + (canvas.width-doc.chart.width*scale)/2 + (seat.geometry.x+seat.geometry.width/2)*scale,
      y: canvas.y + (canvas.height-doc.chart.height*scale)/2 + (seat.geometry.y+seat.geometry.height/2)*scale};
  });
  await page.mouse.click(target.x, target.y);
  await expect(page.locator('.scb-draft-card')).toBeVisible();
  await page.screenshot({path:'test-results/buyer-draft-seat-card.png'});
  await expect(page.locator('.scb-draft-card [data-section]')).not.toBeEmpty();
  await page.locator('.scb-draft-card [data-add]').click();
  await expect(page.locator('.scb-draft-hud [data-count]')).toHaveText('1 preview seat');
  await page.mouse.click(target.x, target.y);
  await page.locator('.scb-draft-card [data-view]').click();
  await expect(page.locator('#sc-preview-3d-canvas canvas')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('.scb-draft-hud [data-back]')).toBeVisible();
  await expect(page.locator('.scb-panorama canvas')).toBeVisible();
  await page.locator('.scb-draft-hud [data-back]').click();
  await page.evaluate(() => window.__SEATCANVAS_PREVIEW_TEST__.focusFirstSeat());
  await page.waitForTimeout(600);
  const point = await page.evaluate(() => window.__SEATCANVAS_PREVIEW_TEST__.firstSeatPoint());
  expect(point).not.toBeNull();
  await page.mouse.click(point.x,point.y);
  await expect(page.locator('.scb-draft-card')).toBeVisible();
  await expect(page.locator('.scb-draft-card [data-price]')).toContainText('95.00');
  await expect(page.locator('#sc-preview-3d-badges .scb-seat-pin')).toBeVisible();
  await page.screenshot({path:'test-results/buyer-3d-seat-card.png'});
  await page.locator('.scb-draft-card [data-cancel]').click();
  await page.locator('#sc-preview-close').click();
});

test('template library inserts editable components and exchanges a shared library', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({width:1440,height:900});
  const url=new URL('/wp-admin/admin.php?page=seatcanvas-editor',playground.serverUrl);
  await page.goto(url.href);
  await page.waitForFunction(()=>Boolean(window.SeatCanvasLibrary&&window.SeatCanvasEditorConfig?.nonce));
  await page.locator('#sc-new-chart').click();
  await expect(page.locator('#sc-import-dialog')).toBeVisible();
  await page.locator('#sc-import-title-input').fill('Library acceptance');
  await page.locator('#sc-import-template').selectOption('blank');
  await page.locator('#sc-import-submit').click();
  await expect(page.locator('#sc-import-dialog')).toBeHidden();
  await expect(page.locator('#sc-chart-select option:checked')).toContainText('Library acceptance',{timeout:60_000});
  await expect(page.locator('#sc-save-state')).toContainText('Draft loaded',{timeout:60_000});
  const chartId=Number(await page.locator('#sc-chart-select').inputValue());
  await page.locator('#sc-library-open').click();
  await expect(page.locator('#sc-library-dialog')).toBeVisible();
  await page.screenshot({path:'test-results/template-library.png'});
  await page.locator('#sc-library-search').fill('Curved rows');
  await page.getByRole('button',{name:'Apply Curved rows with aisles'}).click();
  await expect(page.locator('#sc-library-dialog')).toBeHidden();
  await page.locator('#sc-save').click();
  await expect(page.locator('#sc-save-state')).toHaveText('All changes saved',{timeout:60_000});
  const doc=await getDraftDocument(page,chartId);
  expect(doc.sections).toHaveLength(2);
  expect(doc.objects.filter(o=>o.type==='seat')).toHaveLength(96);
  await page.locator('#sc-library-open').click();
  await page.locator('#sc-library-search').fill('');
  await page.locator('#sc-library-save-selection').click();
  await page.locator('#sc-library-save-name').fill('Saved seating section');
  await page.locator('#sc-library-save-form button[type=submit]').click();
  await expect(page.locator('#sc-library-status')).toContainText('Saved Saved seating section',{timeout:60_000});
  const downloadPromise=page.waitForEvent('download');await page.locator('#sc-library-export').click();
  const download=await downloadPromise;expect(download.suggestedFilename()).toBe('seatcanvas-template-library.json');
  const path=await download.path();
  await page.locator('#sc-library-file').setInputFiles(path);
  await expect(page.locator('#sc-library-status')).toContainText('Imported 47 templates',{timeout:60_000});
  await page.locator('#sc-library-close').click();
});

test('precision alignment and overlap review preserve seat identities', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({width:1600,height:1200});
  await page.goto(new URL('/wp-admin/admin.php?page=seatcanvas-editor',playground.serverUrl).href);
  await page.waitForFunction(()=>Boolean(window.SeatCanvasEditorConfig?.nonce));
  const chartId=await page.evaluate(async()=>{
    const {apiRoot,nonce}=window.SeatCanvasEditorConfig;
    const floor='11111111-1111-4111-8111-111111111111', zone='22222222-2222-4222-8222-222222222222';
    const section='33333333-3333-4333-8333-333333333333';
    const document={schema_version:1,chart:{title:'Precision test',unit:'px',width:1600,height:1000},
      floors:[{id:floor,name:'Ground'}],zones:[{id:zone,name:'Main',floor_id:floor}],
      sections:[{id:section,name:'A',floor_id:floor,zone_id:zone,geometry:{x:100,y:100,width:1000,height:700}}],
      objects:[
        {id:'44444444-4444-4444-8444-444444444444',type:'seat',label:'A',floor_id:floor,section_id:section,geometry:{x:400,y:300,width:20,height:20}},
        {id:'55555555-5555-4555-8555-555555555555',type:'seat',label:'B',floor_id:floor,section_id:section,geometry:{x:460,y:310,width:20,height:20}}
      ],metadata:{}};
    const response=await fetch(apiRoot+'charts',{method:'POST',headers:{'Content-Type':'application/json','X-WP-Nonce':nonce},body:JSON.stringify({title:'Precision test',document})});
    const body=await response.json();if(!response.ok||!body.id)throw Error(body.message||'Create failed');return body.id;
  });
  await page.goto(new URL('/wp-admin/admin.php?page=seatcanvas-editor&chart_id='+chartId,playground.serverUrl).href);
  await expect(page.locator('#sc-save-state')).toContainText('Draft loaded',{timeout:60_000});
  await waitForCanvasLayout(page);
  const mapping=await readCanvasMapping(page),a=chartPoint(mapping,410,310),b=chartPoint(mapping,470,320);
  await page.mouse.click(a.x,a.y);
  await page.keyboard.down('Shift');await page.mouse.click(b.x,b.y);await page.keyboard.up('Shift');
  await expect(page.locator('#sc-selection-type')).toContainText('2 items');
  await page.locator('#sc-precision-open').click();
  await expect(page.locator('#sc-precision-dialog')).toBeVisible();
  await page.locator('#sc-precision-operation').selectOption('left');
  await expect(page.locator('#sc-precision-apply')).toBeEnabled();
  await page.locator('#sc-precision-apply').click();
  await page.locator('#sc-save').click();
  await expect(page.locator('#sc-save-state')).toHaveText('All changes saved',{timeout:60_000});
  const saved=await getDraftDocument(page,chartId);
  expect(saved.objects.map(o=>o.id)).toEqual(['44444444-4444-4444-8444-444444444444','55555555-5555-4555-8555-555555555555']);
  expect(saved.objects.map(o=>o.geometry.x)).toEqual([400,400]);
  await page.locator('#sc-spacing-open').click();
  await expect(page.locator('#sc-spacing-summary')).toContainText('1 possible overlap');
  await page.locator('#sc-spacing-results button').first().click();
  await expect(page.locator('#sc-spacing-dialog')).toBeHidden();
  // Hold the first save response while another edit is made.
  let releaseSave,signalStarted;
  const release=new Promise(resolve=>{releaseSave=resolve});
  const started=new Promise(resolve=>{signalStarted=resolve});
  let intercepted=false;
  await page.route('**/charts/'+chartId+'/draft',async route=>{
    if(intercepted){await route.continue();return}
    intercepted=true;
    const response=await route.fetch();signalStarted();
    await release;await route.fulfill({response});
  });
  await page.locator('#sc-chart-title').fill('Precision first edit');
  await page.locator('#sc-chart-title').blur();
  await started;
  await page.locator('#sc-chart-title').fill('Precision second edit');
  await page.locator('#sc-chart-title').blur();
  releaseSave();
  await expect(page.locator('#sc-save-state')).toHaveText('All changes saved',{timeout:60_000});
  expect((await getDraftDocument(page,chartId)).chart.title).toBe('Precision second edit');
});

test('smart guides and bowed seating generate editable rows', async ({page})=>{
  test.setTimeout(240_000);
  await page.setViewportSize({width:1600,height:1200});
  await page.addInitScript(()=>{window.__SEATCANVAS_E2E__=true});
  await page.goto(new URL('/wp-admin/admin.php?page=seatcanvas-editor',playground.serverUrl).href);
  await page.waitForFunction(()=>Boolean(window.SeatCanvasEditorConfig?.nonce));
  const id=await page.evaluate(async()=>{
    const {apiRoot,nonce}=window.SeatCanvasEditorConfig;
    const f='11111111-1111-4111-8111-111111111111',z='22222222-2222-4222-8222-222222222222';
    const document={schema_version:1,chart:{title:'Studio test',unit:'px',width:1600,height:1000},
      floors:[{id:f,name:'Ground'}],zones:[{id:z,name:'Main',floor_id:f}],
      sections:[{id:'33333333-3333-4333-8333-333333333333',name:'Bowl',floor_id:f,zone_id:z,geometry:{x:100,y:100,width:800,height:500,rotation:0}}],
      objects:[],metadata:{}};
    const response=await fetch(apiRoot+'charts',{method:'POST',headers:{'Content-Type':'application/json','X-WP-Nonce':nonce},body:JSON.stringify({title:'Studio test',document})});
    const body=await response.json();if(!response.ok)throw Error(body.message);return body.id;
  });
  await page.goto(new URL('/wp-admin/admin.php?page=seatcanvas-editor&chart_id='+id,playground.serverUrl).href);
  await expect(page.locator('#sc-save-state')).toContainText('Draft loaded',{timeout:60_000});
  await page.locator('#sc-guides-open').click();
  await page.locator('#sc-guide-objects').uncheck();
  await page.locator('#sc-guide-grid').check();
  await page.locator('#sc-guide-size').fill('20');
  await page.locator('#sc-guide-size').blur();
  await page.locator('#sc-guide-close').click();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('seatcanvas-guide-settings')).gridSize)).toBe(20);
  await waitForCanvasLayout(page);
  const mapping=await readCanvasMapping(page),start=chartPoint(mapping,500,130),end=chartPoint(mapping,517,130);
  await page.mouse.move(start.x,start.y);await page.mouse.down();
  await page.mouse.move(end.x,end.y,{steps:8});await page.mouse.up();
  await expect(page.locator('#sc-selection-type')).toHaveText('Section');
  await page.locator('#sc-inspector-fields').getByRole('button',{name:'Fill / plan seats…'}).click();
  await page.locator('#sc-fill-layout').selectOption('bowed');
  await page.locator('#sc-fill-bow').fill('30');
  await page.locator('#sc-fill-target').fill('40');
  await expect(page.locator('#sc-fill-submit')).toBeEnabled();
  await page.locator('#sc-fill-submit').click();
  await page.locator('#sc-save').click();
  await expect(page.locator('#sc-save-state')).toHaveText('All changes saved',{timeout:60_000});
  const doc=await getDraftDocument(page,id);
  expect(doc.sections[0].geometry.x).toBeCloseTo(120,1);
  const seats=doc.objects.filter(o=>o.type==='seat');
  expect(seats).toHaveLength(40);
  expect(seats.some(o=>Math.abs(o.geometry.rotation)>1)).toBe(true);
  expect(doc.objects.some(o=>o.type==='row')).toBe(true);
});
