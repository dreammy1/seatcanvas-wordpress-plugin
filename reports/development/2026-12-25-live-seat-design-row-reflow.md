# Development report: Live 3D seat designs and row reflow

- Date: 2026-12-25
- Branch / commit / pull request: `fix/live-3d-seat-design-and-row-reflow` (implementation commit `1f4abe6`; this report is recorded in the follow-up documentation commit)
- Task ID: Live seat design preview and inherited inspector settings
- Environment: SeatCanvas WordPress plugin 0.1.29; JavaScript unit tests on Node.js 24.19.0; PHP 8.3.33 CLI. No staging browser session used.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Distinct seat design geometry is used in buyer 3D | Pass (code and syntax) | `assets/buyer/seatcanvas-buyer-3d.js` has style-specific back profiles, arms, seats, legs and recliner geometry; `node --check` passes. Visual staging acceptance remains outstanding. |
| Inspector has a rotating, color-aware 3D preview | Pass (implementation) | `createSeatStylePreview()` mounted from the editor inspector and category editor. The browser rendering itself was not exercised in this run. |
| Zone, section, row and category values inherit to seats, with closer overrides taking precedence | Pass | `resolveSeatStyle()` and buyer model resolution use nearest seat/row/table/section/zone/category values; unit coverage passes. |
| Category name, color, price and seat design can be edited | Pass (implementation) | Category editor writes these values; the 3D category preview reflects the selected design and color. |
| Row resizing retains existing IDs and follows its curved path | Pass | Unit tests cover curved geometry and stable IDs. |
| Deleting a row closes the gap between following sibling rows | Pass | Curved-section compaction unit test passes. |
| Deleting one seat asks first and closes the seat gap | Pass | The editor confirms deletion; curved path reflow unit test passes. |
| Local WordPress browser acceptance | Blocked | The targeted Playwright/WordPress Playground run started the Playground server but did not reach test output before being interrupted. No claim of browser or live staging verification. |

## Changes

- Replaced the near-identical chair meshes with distinct profiles for standard, theatre, dining, folding, armchair, recliner, stool, bench and sofa for two.
- Added a real-time rotating 3D preview to the seat design inspector and category editor, including category color.
- Preserved parent defaults as inherited values; direct child category or style selections remain explicit overrides.
- Resized rows along their existing seat-center polyline while preserving retained seat IDs. Newly generated seats inherit row category and chair design.
- Added row removal compaction and individual-seat removal reflow along the original curved path. Seat deletion still asks for confirmation.
- Bumped the plugin version to 0.1.29.

## Checks run

| Command or test | Result | Notes |
|---|---|---|
| `node --check assets/buyer/seatcanvas-buyer-3d.js` | Pass | Syntax only; no WebGL runtime claim. |
| `node --check assets/editor/seatcanvas-editor.js` | Pass | Syntax only. |
| `node --check assets/editor/seatcanvas-categories.js` | Pass | Syntax only. |
| `npm.cmd run test:unit` | Pass | 110 passed, 0 failed. |
| `php -l` on all `includes/*.php` and `seatcanvas.php` | Pass | All plugin PHP files reported no syntax errors. |
| `npm.cmd run test:e2e -- --grep "WordPress editor supports section movement"` | Blocked | Playground reported ready at localhost, but the test did not begin/output within the available run and was interrupted. |

## Known gaps and risks

- A real browser visual pass is still needed to confirm the WebGL chair proportions, lighting, and dynamic inspector update in the target WordPress environment.
- No staging install was performed. The E2E attempt used local WordPress Playground and never reached the test body.
- Large venue performance with the added style-specific instanced meshes needs a browser check with a high seat count.

## Next suggested task

- Install 0.1.29 on staging and visually verify each chair design in the inspector and buyer 3D view, then test parent inheritance, child overrides, row quantity edits, row deletion and individual-seat deletion against a saved curved section.
