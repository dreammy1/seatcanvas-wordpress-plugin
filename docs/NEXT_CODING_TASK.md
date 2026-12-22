# Next coding task: SC-09 editor interaction engine

**Status:** Blocking editor interaction repair on a dedicated feature branch. Do not merge without explicit approval.  
**Branch:** `feature/sc-09-editor-interaction-engine`

## Acceptance criteria

- Canvas coordinate conversion remains accurate through pan and zoom.
- Pointer sessions are scoped to the initiating pointer and cleaned up on pointer-up, pointer-cancel, lost pointer capture and window blur.
- A click does not create an unnecessary undo snapshot; a real move/resize/vertex/cut-out edit is one undoable operation.
- New objects synchronize selection state and display usable transform handles.
- Sections, stages, rows, tables, booths, GA zones, aisles and entrances support click-drag creation/sizing. Row seat count and direction follow the drag.
- Desktop palette tools can be dragged onto the canvas; tool select followed by canvas drag remains the touch fallback.
- Marquee selection uses actual intersecting rotated bounds.
- Automated tests cover coordinate conversion, pointer lifecycle, rotated bounds, row generation and linked child resizing.

## Safeguards

- Do not push directly to `main`; do not merge without explicit approval.
- No production site edits, price/inventory/booking changes or LatePoint integration.
- Full reference-editor parity, snapping/guides, lasso, grouping and import/tracing remain separate work.

## Validation

- CI runs PHP lint, JavaScript syntax checks, Node regression tests and Composer validation.
- WordPress staging/browser QA is a separate gate and must not be inferred from static tests.
