# Development report: SC-11 WordPress editor browser acceptance

- Date: 2026-12-22
- Branch: feature/sc-11-playwright-editor-e2e
- Base: feature/sc-10-canonical-structure-panel
- Pull request: #14, draft/open/unmerged
- Latest test commit: af618a1be63d223fea9654e21728070dee662ad0
- Task: Add disposable WordPress + Chromium browser coverage for SC-09 canvas interactions and SC-10 Structure.
- Environment: Node.js 22 in GitHub Actions; WordPress Playground with PHP 8.3 and current WordPress; Chromium via Playwright. No hosted WordPress staging or production site is used.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Fresh WordPress instance activates SeatCanvas without LatePoint | Pass | Playground Blueprint activates SeatCanvas |
| Editor opens with authenticated admin session | Pass | Playwright admin editor page |
| Chart can be seeded and loaded through authenticated REST API | Pass | Draft loaded state and editor chart data |
| Canvas pointer click selects the seeded section | Pass | Inspector reports Section |
| Canvas drag moves section and autosaves geometry | Pass | Canonical draft REST polling assertion |
| Canvas drag creates row and linked seats | Pass | Saved row and seat_ids count assertion |
| Seat-select tool selects a generated child seat | Pass | Inspector reports seat |
| Structure tree reflects floors/zones/sections/row/seats | Pass | DOM records checked against canonical document |
| Linked seats appear only once below owning row | Pass | Child IDs and duplicate-count assertions |
| Canvas seat selection is highlighted; tree row selection selects canvas row | Pass | aria-selected and inspector assertions |
| Structure panel remains usable at tablet/phone viewport widths | Pass in Chromium viewport emulation | 900px and 390px viewport checks |
| Escape closes Structure panel and restores toolbar expanded state | Pass | Escape and aria-expanded assertions |
| Hosted staging, touch hardware, Safari/Firefox, screen reader | Not run | Separate manual acceptance still required |

## Changes

- Added exact-version dev dependencies for Playwright Test and WordPress Playground CLI in package.json.
- Added Playwright configuration with one worker and failure diagnostics.
- Added a disposable WordPress Playground test that mounts and activates SeatCanvas without a booking plugin, seeds a canonical chart through authenticated REST, and exercises the editor with real Chromium pointer/keyboard events.
- Added a GitHub Actions workflow for feature branches and pull requests. It runs the existing Node regression suite, executes the browser test and uploads diagnostics.
- Fixed the editor startup exception caused by attaching the Quick Search input listener before the dialog creates the input. The listener now attaches in the dialog creation routine. The same fix is present on SC-09, SC-10 and SC-11.
- Fixed stale chart transforms when responsive layout changes the canvas viewport. A ResizeObserver now recalculates the backing canvas size and fit transform. The same fix is present on SC-09, SC-10 and SC-11.
- Updated the browser test to wait for responsive layout frames and recalculate chart-to-screen coordinates after the inspector changes size.

## Checks run

| Check | Result | Evidence |
|---|---|---|
| PHP lint, JavaScript syntax, Node tests, Composer validation | Pass | GitHub Actions run 51075187367 |
| WordPress Playground + Chromium browser acceptance | Pass | GitHub Actions run 51075187514 |
| Packaged browser diagnostics upload | Pass | Browser workflow completed successfully |
| Hosted WordPress browser/staging | Not run | No hosted staging session configured |
| Production deployment | Not performed | No site was modified |

## Known gaps and risks

- The passing browser test covers selection, move, row generation, linked seats, seat selection, Structure hierarchy, selection sync and responsive panel behavior. It does not yet exercise all gestures such as resize handles, palette drag/drop, pointer-cancel/lost-capture, undo/redo after each gesture, or real touch input.
- WordPress Playground does not establish compatibility with the user's hosting stack, database configuration, browser extensions or caching/security plugins.
- 900px and 390px checks are Chromium viewport emulation, not real tablet/phone hardware.
- Safari, Firefox, real touch hardware, screen-reader use and hosted staging remain separate validation gates.
- PR #12 (SC-09), PR #13 (SC-10) and PR #14 (SC-11) remain draft and unmerged pending real staging acceptance.

## Next suggested task

- SC-12: complete keyboard navigation for the canonical Structure tree (ArrowUp/Down, ArrowLeft/Right, Home/End, Enter/Space and roving focus), with automated browser coverage. Keep the hosted staging acceptance matrix as a required pre-merge gate.
