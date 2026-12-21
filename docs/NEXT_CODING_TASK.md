# Next coding task: SC-04 responsive standalone 2D editor

**Status:** In progress.  
**Branch:** `feature/sc-04-polygon-vertex-editing`, stacked on the SC-04 editor implementation in PR #6.

## Source of truth
Use `docs/product/editor-designer-panel-requirements.md` and `docs/product/frontend-3d-buyer-ux-requirements.md`, transcribed from the user's uploaded PDF. Use the uploaded Hockey Arena JSON as a real fixture. The fixture is a SeatLayer-style export, not yet proven compatible with SeatCanvas schema v1; do not claim direct import until an explicit adapter and round-trip tests exist.

## Implemented in this vertical slice
- Responsive WordPress editor shell and chart picker.
- Polygon vertex insertion/deletion and single-object resize/rotate handles, including rotation-aware rectangular handles, hit testing and resize coordinates.
- Aisle width edits update the aisle's thickness dimension (geometry.height) without shortening its run length.
- Repeat-row workflow creates 1–20 additional rows with linked seat objects, stable unique IDs, preserved category/numbering settings and configurable vertical spacing.
- Mirror row reflects linked seats across the row centerline, reverses their spatial order and reapplies ascending left-to-right seat numbers while retaining each seat's category and metadata.
- Split row divides a row with at least four seats into two linked rows at the midpoint, reassigns existing seat row_id references and preserves seat IDs, numbering and category data.
- Contextual inspectors for sections, rows, seats, tables, booths, stages, aisles and entrances.
- Table placement with linked chair objects; booth placement; General Admission, aisle and entrance placement.
- General Admission placement with canonical schema-v1 capacity, accessible-capacity, per-order limit and entry-label fields; G keyboard shortcut.
- Authenticated chart list/create/load using the SC-03 REST API.
- 2D canvas with fit, zoom, pan, rectangular and polygon section drawing, stage drawing, row/seat placement and selection.
- Stable UUIDs for created editor elements; contextual label/geometry inspector.
- Polygon section geometry with point-in-polygon selection and vertex-preserving move/duplicate.
- Chart-local ticket category model (name, color, base price), category chips and guarded rename/delete; assign categories to selected elements and propagate row assignment to its seats.
- Parametric row generator with configurable seat count, center spacing and optional curved radius.
- Floor/zone management actions with guards against deleting referenced zones or non-empty floors.
- Seat deletion updates parent row references to keep the canonical document graph consistent.
- Marquee selection, Shift-click add/remove, multi-item group movement, duplicate/delete for single selection, undo/redo and keyboard shortcuts for core tools.
- Autosave using expected_draft_revision_id and explicit HTTP 409 conflict handling.
- Publish gate requiring a floor and section.

## Remaining SC-04 work
- Full 19-tool rail and shortcut coverage; curved section controls.
- Floor/zone management: rename floors, add/rename/delete zones, and guarded deletion of empty floors. Full section reassignment preview and richer CRUD UI remain open.
- Live validation chip and publish readiness checks now mirror the canonical PHP validator's UUID, record-name, object-type, geometry, capacity, reference and linked-seat rules, plus editor readiness checks for empty floors/sections and degenerate section polygons; category and duplicate seat-number warnings remain editor guidance.
- Bulk category assignment across multi-selection, including propagation to linked row/table seats.
- Brush/select-similar and remaining group property editing.
- Category model and category bar are a basic vertical slice; price tiers and buyer-side GA availability/capacity enforcement remain open.
- Parametric row seat generation supports count, spacing and a simple arc; repeat/mirror/split row operations are implemented. Rectangular and polygon sections now have bounded bulk-fill actions that create linked rows and seats. Polygon fill uses scanline placement with a conservative seat-footprint clearance, rejects rows that cannot fit inside concave boundaries, checks same-floor seat collisions and validates the whole batch before mutation. Cut-outs and advanced curve controls remain open.
- Reference plan/PDF tracing, import modal, wayfinding, media hierarchy and accessibility tags.
- Buyer preview wrapper and editor E2E test suite. The live validation chip now covers the canonical PHP validator's principal record and relationship rules; parity still requires automated validator fixture tests and WordPress/browser runtime verification. Polygon geometry helpers now have Node unit tests; full browser interaction and visual verification remain outstanding.

## Validation limitations
Static lint and browser automation must be reported separately. No WordPress staging environment is connected, so do not deploy or modify the user's live site. No LatePoint or booking integration is in this task.
