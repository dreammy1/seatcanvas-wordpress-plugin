# Development report: SC-09 editor interaction engine

- Date: 2026-12-22
- Branch: `feature/sc-09-editor-interaction-engine`
- Commit / pull request: pending
- Task ID: SC-09
- Environment: Repository source inspection plus automated checks. No reproducible WordPress browser session was available; no staging/runtime/device test is claimed.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Centralized canvas coordinate and pointer helpers | Implemented; CI pending | `assets/editor/seatcanvas-interaction.js` |
| Pointer ID tracking and cancellation recovery | Implemented in source; browser QA not run | Canvas handlers |
| Lazy undo snapshot on actual gesture mutation | Implemented in source; browser QA not run | `checkpointGesture` |
| Drag-sized drawing and row generation | Implemented in source; browser QA not run | `draw`, `drawRow` |
| Desktop palette drag/drop | Implemented in source; browser QA not run | `setupPaletteDragDrop` |
| Selection synchronization and larger transform targets | Implemented in source; browser QA not run | placement and transform helpers |
| Marquee intersects rotated bounds | Implemented; CI pending | Interaction helpers |
| Linked row/table seats follow parent resize | Implemented; CI pending | `resizeLinkedGeometry` helper |
| Automated regression coverage | Added; CI pending | `tests/js/seatcanvas-interaction.test.js` |

## Changes

- Added a pure helper module for local/world/screen coordinates, pointer sessions, drag rectangles, rotated bounds, row layout and child-seat resize transforms.
- Reworked editor pointer lifecycle to track one initiating pointer and handle pointer-up, pointer-cancel, lost capture and window blur.
- Deferred undo checkpoint creation until a gesture actually changes geometry.
- Added click-drag placement/sizing for sections, stages, rows, tables, booths, GA, aisles and entrances. Rows now generate evenly spaced linked seats along the drag direction.
- Added desktop palette drag/drop; touch flow remains tap a tool, then draw/place on canvas.
- Fixed selection state on created elements, row hit testing for rotated rows, marquee hit testing, handle target sizes and seat-circle placement so rendered seat centers match the geometry used by hit-testing.
- Added automated tests, enqueued the new helper before the editor, updated CI syntax checks and bumped plugin version to 0.1.1.

## Checks run

| Check | Result | Notes |
|---|---|---|
| Node interaction regression tests | Pending CI | Eight tests |
| Existing Node suite | Pending CI | `node --test tests/js/*.test.js` |
| PHP lint | Pending CI | Workflow check |
| JS syntax | Pending CI | Includes interaction helper |
| Composer validation | Pending CI | Workflow check |
| WordPress staging/browser test | Not run | Browser access not verified in this implementation session |
| Touch, Safari, Firefox and screen-reader QA | Not run | Requires hands-on device/browser testing |

## Known gaps and risks

- The supplied staging editor still requires direct hands-on verification using this branch package; this report does not claim the reported problems are resolved in a live browser.
- Palette drag/drop uses native desktop HTML drag-and-drop. Mobile uses select-tool then canvas drag; direct touch-drag from the palette is not implemented.
- Advanced snapping/guides, align/distribute/group/lock, true lasso, template blocks and reference tracing/import are out of scope for this first recovery slice.
- Row/table resize transform and row hit behaviour need browser QA at different zoom levels; unit coverage only verifies the pure geometry.
- No live WordPress site was modified.

## Next suggested task

- Run the staging interaction acceptance matrix on this branch for draw/drop/select/move/resize/undo/redo at multiple zoom levels, then fix any browser-reproduced issues before advancing editor feature parity.
