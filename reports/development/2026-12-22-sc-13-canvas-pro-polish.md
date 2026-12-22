# SC-13 canvas interaction and buyer-preview polish

**Date:** 2026-12-22  
**Branch:** feature/sc-13-canvas-pro-polish  
**Base:** feature/sc-12-structure-keyboard-navigation  
**Plugin version:** 0.1.2 (no schema migration)

## User-reported issues addressed

The tested SC-09 editor could drag items, but movement was not smooth enough; resizing/position handles were hard to use; palette defaults were undersized; newly inserted items could overlap; Duplicate and Delete appeared unresponsive; and the editor did not offer an obvious buyer Preview or 2D/3D mode switch.

## Changes

### Canvas movement and transforms
- Coalesced high-frequency pointermove events to one animation-frame update; pointerup flushes the final pointer position so the last drag delta is not lost.
- Enlarged transform hit targets and drawn handles.
- Added top, right, bottom and left edge handles alongside all four corners and rotation.
- Added a line-endpoint resize model for rows.
- Reworked independent edge/corner resize math and scaling of custom polygon points.
- Flushes queued pointer work when pointer capture is cancelled/lost or the browser window loses focus, then clears the gesture state cleanly.

### Sizing and placement
- Increased common default tool footprints: section 360×220, stage 280×110, table 140×105, booth 200×140, General Admission 320×200, aisle 180×32, entrance 84×38, plus a larger fallback.
- Increased table/row generated seat footprints to 20×20 and standalone seats to 24×24.
- Increased label defaults to 160×48 and wayfinding markers to 36×36.
- Added a collision-aware placement search that first tries the requested point, then finds the nearest open slot with consistent spacing, wrapping to another row when needed. Section creation includes existing section bounds as obstacles.
- Table and row generated seats retain linked object IDs and parent membership.

### Inspector actions
- Replaced inline one-off handlers with dedicated duplicate/delete routines wired through explicit click listeners.
- Duplicate now attempts side-by-side placement and remaps linked IDs for row/table seat copies, carries section children and relevant seat attributes, and copies section 3D metadata.
- Delete cleans up linked seats, parent seat_ids, seat attributes and section 3D metadata. Both operations are undo-checkpointed.
- Added accessible labels and descriptive title hints.

### Draft buyer Preview
- Added prominent topbar 2D, 3D and Preview controls.
- Added responsive, read-only preview modal with 2D Map / 3D Venue mode buttons.
- 2D renders from an in-memory snapshot of the current editor draft.
- 3D lazily imports the existing SeatCanvas buyer model builder and Three.js buyer renderer. When WebGL/import is unavailable it returns to the 2D preview and displays a fallback status.
- The preview does not publish the draft, call a public chart route or persist a new preview copy server-side. It is a local view of the current editor session.
- Escape closes the modal; keyboard focus is trapped while open and restored to the previous control on close.

## Automated coverage added
- Unit tests cover adjacent collision-aware placement and chart-edge wrapping.
- Browser test adds pointer-driven section corner resize and edge resize, inspector duplicate/delete actions on a linked row, and the 2D/3D preview controls.
- Existing WordPress Playground + Chromium scenarios remain in the same test suite.

## Verification status
- PHP lint and editor JavaScript syntax passed on the earlier CI run before unit tests were reached.
- The first unit/browser workflow run failed in three unit assertions. Two assertions still used the old 16px seat footprint center offset; the new 20px footprint changes the center offset to 10px. The new placement helper also initially validated size dimensions as an x/y point. Both issues were corrected in follow-up commits.
- Follow-up CI for the corrected branch is being rerun; do not treat the earlier failed run as passing.
- Package workflow added: .github/workflows/build-sc13-installable-zip.yml. It verifies the plugin structure, PHP syntax and ZIP integrity before uploading the installable artifact.

## Not covered / release gate
- Hosted WordPress staging, real devices, Safari/Firefox and screen-reader acceptance have not been performed.
- WebGL 3D preview success must be verified on an actual WebGL-capable browser; Chromium automation may exercise the supported fallback depending on runner capabilities.
- Rotated geometry, touch hardware, drag cancellation and parent-linked seat layout still need hands-on staging review.
- No live WordPress site was changed and no PR was merged.
