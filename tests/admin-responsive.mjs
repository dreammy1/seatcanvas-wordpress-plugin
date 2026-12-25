// Layout smoke test for the shared admin styles. WordPress runtime is not loaded.
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const css = await readFile(new URL('../assets/admin/seatcanvas-admin.css', import.meta.url), 'utf8');
const editorCss = await readFile(new URL('../assets/editor/seatcanvas-editor.css', import.meta.url), 'utf8');
const browser = await chromium.launch({ headless: true });
try {
  for (const width of [320, 375, 768, 1024, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    await page.setContent(`<meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0} ${css}</style>
      <div id="wpbody-content"><div class="wrap sc-admin"><h1>SeatCanvas settings</h1>
      <form><table class="form-table"><tbody><tr><th>Integration</th><td><label><input type="checkbox"> Enable</label></td></tr></tbody></table><button class="button button-primary">Save settings</button></form>
      <h2>Charts</h2><table class="widefat"><thead><tr><th>Title</th><th>Status</th></tr></thead><tbody><tr><td data-label="Title"><a href="#">Arena</a></td><td data-label="Status">Published</td></tr></tbody></table>
      <section><h2>Reservation</h2><textarea>550e8400-e29b-41d4-a716-446655440001</textarea></section></div></div>`);
    const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth, panel: document.querySelector('.sc-admin').getBoundingClientRect().right }));
    assert.ok(dimensions.content <= dimensions.viewport, `Horizontal overflow at ${width}px: ${JSON.stringify(dimensions)}`);
    assert.ok(dimensions.panel <= dimensions.viewport, `Panel clipped at ${width}px`);
    await page.close();
    console.log(`Admin layout ${width}px passed`);
    const editor = await browser.newPage({ viewport: { width, height: 800 } });
    await editor.setContent(`<meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0} ${editorCss}</style>
      <div class="wrap seatcanvas-editor-wrap"><div id="seatcanvas-editor" class="sc-editor">
      <header class="sc-topbar"><div class="sc-topbar-start"><div class="sc-brand"><span class="sc-brand-mark">S</span><input value="Arena"></div></div>
      <button class="sc-command-launch">Find or do anything</button><div class="sc-top-actions"><button class="button">3D templates library</button><span class="sc-save-state">All changes saved</span><button class="button">Preview</button><button class="button">Publish</button></div></header>
      <div class="sc-workspace"><aside class="sc-leftbar"><div class="sc-tool-group"><button class="sc-tool">Select</button></div></aside>
      <main class="sc-canvas-area"><div class="sc-canvas-toolbar"><span>Canvas tools</span><div><button class="button">Zoom</button></div></div><div class="sc-canvas-viewport"></div></main>
      <aside class="sc-inspector"><div class="sc-inspector-fields"><div class="sc-field"><label>Width</label><input value="100"></div></div></aside></div></div></div>`);
    const editorDimensions = await editor.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
    assert.ok(editorDimensions.content <= editorDimensions.viewport, `Editor overflow at ${width}px: ${JSON.stringify(editorDimensions)}`);
    await editor.close();
    console.log(`Editor shell ${width}px passed`);
  }
} finally {
  await browser.close();
}
