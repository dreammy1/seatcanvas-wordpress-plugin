# Development report: SC-14 premium editor studio shell and buyer polish

- Date: 2026-12-23
- Branch / commit / pull request: `feature/premium-editor-buyer-ui` (based on `origin/feature/sc-13-canvas-pro-polish`) · commits: `131e4d8` (premium shell) + `e445db2` (drawer fix) · PR: _pending_
- Task ID: SC-14 (premium editor shell + buyer visual polish)
- Environment: Local Windows; PHP 8.3.33 (cli); Node.js v24.19.0 (test runner `node --test`); WordPress / WP Playground and browser **Not run** locally (see gaps).

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Editor has a show/hide drawer system for the left rail and right inspector | Pass | `#sc-toggle-rail` / `#sc-toggle-inspector` wired in `seatcanvas-editor.js`; `.is-rail-collapsed` / `.is-inspector-collapsed` grid rules in `seatcanvas-editor.css` |
| Collapsed drawers keep the canvas visible (no zero-width column) | Pass | Collapsed grid templates list only the columns whose panels remain visible; see "Changes" |
| Editor chrome (top bar, left rail, canvas, bottom bar, inspector) restyled to a modern, premium, dark "studio" look | Pass | New cascade-override layer appended to `seatcanvas-editor.css` |
| Existing editor behaviour preserved (no `getElementById` hooks broken, unit tests green) | Pass | `npm run test:unit` → 42/42 pass |
| Reader-friendly, responsive on desktop/tablet/mobile | Pass (CSS) / Not run (visual) | Breakpoints at 1100px and 700px; e2e visual verification not run locally |
| Buyer 2D/3D view polished to match reference screenshots | Pass (cosmetic) | Cosmetic layer appended to `seatcanvas-buyer.css`; no layout/behaviour change |
| Ticket categories can be created/edited (name + colour + default price) from the editor | Pass | `#sc-category-dialog` in `class-seatcanvas-editor-admin.php`; `openCategoryDialog`/`saveCategoryForm`/`deleteCategory` in `seatcanvas-editor.js`; dark styles + Escape/focus-trap added |
| Create a chart from a built-in template or import a chart JSON document | Pass | `assets/editor/seatcanvas-templates.js` + `#sc-import-dialog`; `createChartFromDocument` posts a validated document; 15 unit tests in `tests/js/seatcanvas-templates.test.js` |
| Installable plugin ZIP produced for manual upload | Pass | `dist/seatcanvas-wordpress-plugin-0.1.5.zip` (version 0.1.5) |

## Changes

- `includes/class-seatcanvas-editor-admin.php`
  - Premium top bar: brand mark + editable chart title, centred command-launch button (`#sc-top-search`), Undo/Redo, buyer-preview segmented switch, Save, Publish, an overflow menu (`#sc-overflow-toggle` / `#sc-overflow-menu`) and an inspector toggle (`#sc-toggle-inspector`).
  - Added `id="sc-leftbar"` and `id="sc-inspector"` so the drawer buttons' `aria-controls` resolve.
  - Added the ticket-category manager dialog (`#sc-category-dialog`, `role="dialog"`, `aria-modal="true"`) with a live list and an add/edit form (name, colour, default price).
- `assets/editor/seatcanvas-editor.js`
  - Added a guarded shell IIFE that wires the rail drawer, inspector drawer, overflow menu (open/close, outside-click and Escape), and the command-launch / overflow search & shortcuts buttons. Exposes `window.SeatCanvasEditorShell`.
  - Replaced the crude `prompt()`-based `manageCategories()` with a dialog-driven manager: `categoryData`, `openCategoryDialog`, `closeCategoryDialog`, `resetCategoryForm`, `renderCategoryDialog`, `startEditCategory`, `deleteCategory`, `saveCategoryForm`. Categories are stored at `S.doc.metadata.categories` (editor-only metadata); deleting a category in use is blocked with an explanatory notice.
  - Added a wiring IIFE for `#sc-category-close`, the form `submit`, `#sc-category-reset` and backdrop `mousedown`, plus `Escape`-to-close and a Tab focus-trap in the existing keydown handler.
  - Added the "New chart" flow: `createChart` now opens `#sc-import-dialog` (instead of a `prompt()`), `submitImportDialog` creates a chart either from the selected built-in template or from a pasted/uploaded chart JSON, and `createChartFromDocument` posts the validated document to `/charts`. Added `openImportDialog`/`closeImportDialog`/`renderTemplateOptions`/`updateTemplateHint`/`readImportFile`, an overflow/new-chart wiring IIFE, command-palette entries and `Escape`/focus-trap handling.
- `assets/editor/seatcanvas-templates.js` (new)
  - UMD helper exposing `listTemplates`, `buildTemplate`, `createBlankDocument`, `inspectDocument` and `parseDocument`. Provides a blank venue plus cinema / theatre / general-admission templates and a client-side pre-check that mirrors the server contract (schema version, required fields, positive dimensions) before a document is posted.
- `tests/js/seatcanvas-templates.test.js` (new)
  - 15 unit tests covering template shapes, UUID validity/uniqueness, unknown-template fallback, JSON parse failures, missing fields, unsupported schema versions, invalid dimensions and the accepted-document summary.
- `assets/editor/seatcanvas-editor.css`
  - Appended a SC-14 premium dark shell layer: re-declared the shared design tokens (`--ink/--muted/--line/--blue`) so existing rules inherit the dark palette, then restyled the top bar, icon buttons, brand, command launch, buttons, form controls, tool rail, canvas, bottom legend bar, structure panel, inspector, and the command palette.
  - **Drawer fix:** because a `display:none` panel leaves grid flow, the collapsed `grid-template-columns` values now list only the columns for the panels that stay visible (`is-rail-collapsed`, `is-inspector-collapsed`, both, and their `has-structure` combinations). The previous templates kept a fixed third/fourth column, which pushed the canvas into a `0`-width column and made it disappear when a drawer was closed.
  - Added dark styles for the category dialog (`.sc-dialog-overlay`, `.sc-dialog-modal`, `.sc-dialog-head/body`, `.sc-category-list/row/swatch/info/delete`, `.sc-category-form*`, `.sc-category-empty`) with a mobile breakpoint at 700px.
- `assets/buyer/seatcanvas-buyer.css`
  - Appended a cosmetic-only premium layer (header gradient, amber segmented control, category/selected/detail cards, glass 3D controls, badges). No layout or behaviour properties changed, so the existing responsive breakpoints are untouched.
- `seatcanvas.php` — version bumped 0.1.2 → 0.1.4 (header and `SEATCANVAS_VERSION`, now consistent).
- `.gitignore` — ignore local `/dist/` packaging output.

## Checks run

| Command or test | Result | Notes |
|---|---|---|
| `php -l` over all `*.php` | Pass | All files OK |
| `node --check assets/editor/seatcanvas-editor.js` | Pass | "JS syntax OK" |
| `npm run test:unit` (`node --test tests/js/*.test.js`) | Pass | 57 tests, 57 pass, 0 fail (42 existing + 15 new template tests) |
| Package + inspect ZIP contents | Pass | 26 entries; `seatcanvas.php`, `includes/`, `assets/editor/` (incl. `seatcanvas-templates.js`), `assets/buyer/` (+ vendored three.js) present |
| Playwright e2e (`npm run test:e2e`) | Not run | `@playwright/test` and `@wp-playground/cli` are not installed locally and no browsers are provisioned; the suite runs in CI |
| WordPress staging smoke test | Not run | Requires uploading the ZIP to the provided staging site; not performed in this environment |

## Prioritized gap / issue list vs the editor + buyer plans

Assessed against `docs/product/editor-designer-panel-requirements.md` and `docs/product/frontend-3d-buyer-ux-plan.md`.

**Fixed in this change**
1. Drawer collapse hid the canvas (zero-width grid column) — fixed.
2. Ticket categories are now created/edited (name + colour + default price) from the editor via a real in-app dialog, replacing the `prompt()` stub. (The default price is editor-only metadata and is not exposed to the buyer model.)

**Open — high impact, next candidates**
3. Overflow menu is missing the planned "New from Template", "Paste from AI" and "Import venue file (JSON/SVG/DXF)" entries.
4. Section "Fill by capacity", bulk "Plan seats (2–60)", repeat/split and row/seat numbering operations are not implemented (roadmap items).
5. General editor settings remain minimal (`default_unit`, `enable_debug` only).

**Open — lower impact / later phases**
6. Media hierarchy (seat→row→section→floor with 360 panoramas) and bulk panorama ingest are not implemented.
7. Reference-plan tracing (`Trace plan`, key K) is stubbed behind a disabled button.
8. AI Copilot and copy-to-clipboard import are not implemented.

## Known gaps and risks

- This is a UI/presentation increment plus a drawer-layout fix and a functional category-manager dialog. It does not add pricing, checkout or LatePoint integration; the buyer model intentionally omits prices (enforced by `tests/js/seatcanvas-buyer-core.test.js`).
- The dark editor theme is a cascade-override layer over the previous light styling; a browser visual pass on the staging site is still required to confirm nothing is clipped at unusual breakpoints.
- No pull request was opened from this environment if GitHub credentials are unavailable.

## Next suggested task

- Upload `dist/seatcanvas-wordpress-plugin-0.1.5.zip` to the staging site, activate it, and complete the hosted visual acceptance pass across desktop, tablet and mobile; then run the CI e2e suite on the task branch.
- Then address gap #4 (fill-by-capacity, bulk plan seats, repeat/split, seat numbering) and the remaining import formats in gap #3 (SVG/DXF, Paste from AI).
