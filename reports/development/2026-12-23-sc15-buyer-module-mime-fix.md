# Development report: SC-15 buyer module MIME-type load failure fix

- Date: 2026-12-23
- Branch / commit / pull request: `feature/premium-editor-buyer-ui` · commit: (see below) · PR: https://github.com/dreammy1/seatcanvas-wordpress-plugin/pull/new/feature/premium-editor-buyer-ui
- Task ID: SC-15 (buyer 2D/3D renderer failed to load on the deployed host)
- Environment: Local Windows; PHP 8.3.33 (cli); Node.js v24.19.0 (`node --test`). Deployed host: `https://deploy.co4.in` (Apache). Browser acceptance: verified via HTTP `Content-Type` inspection.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Buyer 2D renderer no longer fails with "Failed to fetch dynamically imported module" | Pass | All `assets/buyer/*` ES modules renamed `.mjs` → `.js`; no `.mjs` references remain |
| Root cause identified with runtime evidence | Pass | Live site returned `Content-Type: text/html` for `.mjs`; `text/javascript` for `.js` |
| Fix is host-independent (no server config change required) | Pass | Extension rename only; no `.htaccess`/MIME-map edits |
| All internal imports and enqueues updated | Pass | `class-seatcanvas-buyer.php`, `seatcanvas-editor.js`, buyer core/3d/entry imports, JS test |
| Unit tests green; plugin lint-clean | Pass | `npm run test:unit` → 77/77; `php -l` clean |
| Installable plugin ZIP produced | Pass | `dist/seatcanvas-0.1.7.zip` (28 entries, 0 `.mjs`) |

## Root cause

The deployed host served `.mjs` files with `Content-Type: text/html`. Browsers refuse to execute ES modules when the MIME type is not a JavaScript type, producing:

> `The 2D buyer renderer could not load: Failed to fetch dynamically imported module: …/seatcanvas-buyer-core.mjs`

`HTTP HEAD` checks against the live plugin directory confirmed `.mjs` → `text/html` while `.js` → `text/javascript` and `.css` → `text/css`. Renaming the modules to `.js` avoids depending on any host MIME configuration.

## Changes

- `assets/buyer/seatcanvas-buyer.mjs` → `assets/buyer/seatcanvas-buyer.js` (entry; import specifiers updated).
- `assets/buyer/seatcanvas-buyer-core.mjs` → `assets/buyer/seatcanvas-buyer-core.js`.
- `assets/buyer/seatcanvas-buyer-3d.mjs` → `assets/buyer/seatcanvas-buyer-3d.js` (import specifiers updated).
- `includes/class-seatcanvas-buyer.php`: enqueue path now `assets/buyer/seatcanvas-buyer.js`.
- `assets/editor/seatcanvas-editor.js`: admin preview dynamic-import paths updated to `.js`.
- `tests/js/seatcanvas-buyer-core.test.js`: require paths updated to `.js`.
- `seatcanvas.php`: version 0.1.6 → 0.1.7.

## Checks run

| Command | Result |
|---|---|
| `node --test tests/js/` (via `npm run test:unit`) | Pass — 77/77 |
| `php -l` on all PHP files | Pass |
| `Select-String -Pattern '\.mjs'` across `assets/`, `includes/`, `tests/` | Pass — 0 matches |
| ZIP build + entry verification | Pass — `dist/seatcanvas-0.1.7.zip`, 28 entries, 0 `.mjs` |
| Live-site `Content-Type` HEAD check | Pass — `.js` served as `text/javascript` |

## Known gaps and risks

- The `.mjs` fix is verified by MIME inspection and unit tests; full interactive buyer acceptance on the deployed host is recommended after re-upload.
- Renaming internal module files is a breaking change for any cached references; hard-refresh or cache purge after deploy is advised.

## Next suggested task

- Editor gap work: validation hardening, change-seat-count preview, bulk "Plan seats" 2–60 sections, SVG/DXF + Paste-from-AI import, and completion of remaining partial tools.

## Commit

- Commit SHA: recorded in the following commit that adds this report.
