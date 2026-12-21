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
- Rectangular section curve slider (-100 to 100) changes sampled boundary geometry; hit-testing and bulk-fill placement use the same sampled outline. Polygon sections keep direct vertex editing and disable the rectangular curve slider.
- Chart-local ticket category model (name, color, base price), category chips and guarded rename/delete; assign categories to selected elements and propagate row assignment to its seats.
- Parametric row generator with configurable seat count, center spacing and optional curved radius.
- Floor/zone management actions with guards against deleting referenced zones or non-empty floors.
- Seat deletion updates parent row references to keep the canonical document graph consistent.
- Marquee selection, Shift-click add/remove, multi-item group movement, duplicate/delete for single selection, undo/redo and keyboard shortcuts for core tools.
- Autosave using expected_draft_revision_id and explicit HTTP 409 conflict handling.
- Publish gate requiring a floor and section.

## Remaining SC-04 work
- Tool rail and shortcut coverage now includes Select (V), Seat select (C), Select similar (M), Brush select (A), Pan (H/Space), Section (O), Row (R), Table (T), Booth (B), Standing area (G), Focal point (F), Text (X), Wayfinding (W), Paint category (P), Seat types (Y), Edit points (N), Help (?) and Quick search (Ctrl+K). Trace from plan (K) is visibly disabled until a secure private reference-plan uploader and tracing flow exist. Rectangular section curve controls and normalized rectangular/round section cut-outs are implemented. Cut-outs support inspector editing of normalized bounds and direct canvas dragging; movement is clamped to the parent section and rejected if it overlaps another cut-out or linked seat. Direct resize handles, polygon/curved/rotated parents remain open.
- Floor/zone management: rename floors, add/rename/delete zones, and guarded deletion of empty floors. Full section reassignment preview and richer CRUD UI remain open.
- Live validation chip and publish readiness checks now include canonical UUID, record-name, object-type, geometry, capacity, reference and linked-seat rules, plus extension validation for focalPoint, seatAttributes, sections3D and wayfinding/step-free route points. Editor readiness checks for empty floors/sections and degenerate polygons remain; category and duplicate seat-number warnings remain editor guidance.
- Bulk category assignment across multi-selection, including propagation to linked row/table seats.
- Brush/select-similar and remaining group property editing.
- Category model and category bar are a basic vertical slice; price tiers and buyer-side GA availability/capacity enforcement remain open.
- Parametric row seat generation supports count, spacing and a simple arc; repeat/mirror/split row operations are implemented. Rectangular and polygon sections now have bounded bulk-fill actions that create linked rows and seats. Polygon fill uses scanline placement with a conservative seat-footprint clearance, rejects rows that cannot fit inside concave boundaries, checks same-floor seat collisions and validates the whole batch before mutation. Cut-outs support bounded rectangular/round holes in straight rectangular sections; polygon/curved/rotated cut-outs and advanced curve controls remain open.
- Reference plan/PDF tracing and import modal remain open. Basic wayfinding markers/step-free route geometry and seat accessibility/view tags are in the editor; wayfinding route calculation, 360 media hierarchy/ingest and richer accessibility workflows remain open.
- Buyer preview wrapper and editor E2E test suite. PHP regression fixtures now cover pluginExtensions, seat UUID binding, 3D slope limits, section curve limits, wayfinding and step-free route validation; the repository workflow still does not execute PHPUnit. Polygon geometry helpers have Node unit tests. WordPress/browser runtime, keyboard/focus, touch and visual verification remain outstanding.

## PDF-aligned extension work
- Optional `pluginExtensions` is part of the schema-v1 contract for focalPoint, section 3D settings (tier, slope preset/degrees and front elevation), and per-seat accessibility/view tags.
- Basic Wayfinding objects carry a typed marker; step-free route geometry requires at least two finite points. The current editor draws straight segment routes only and is not a path-finding engine.
- Section inspectors expose Flat 0°, Gentle 8°, Stadium 22°, Steep 30°, slope 0–45°, tier 0–3 and explicit/automatic front elevation. These are design metadata for future 3D rendering, not a 3D renderer.
- Help (?) now displays the 19 documented shortcuts and Quick search (Ctrl+K) searches editor actions. Trace from plan (K) remains disabled pending a secure private PDF/image upload and tracing pipeline.


## SC-04 follow-up — rectangular and round section cut-outs
- Added schema-v1 geometry.cutouts for up to 50 normalized rectangular or round holes inside a rectangular section. Every cut-out has a globally unique UUID and positive bounds contained within its parent.
- PHP and editor validation reject malformed/unknown fields, duplicate IDs, overlapping or out-of-bounds holes, unsupported parent geometry (custom polygon, curved or rotated section), and cut-outs that intersect linked seat footprints.
- The editor inspector can add/remove rectangular and round cut-outs. Canvas rendering uses an even-odd fill so the holes are visibly empty; section hit-testing ignores the hole area.
- Bulk fill preflight checks each proposed seat footprint against cut-outs. Adding a hole also avoids preset positions occupied by linked seats. Rotation and curve editing are disabled while holes exist.
- Node geometry tests and PHPUnit regression cases cover normalized coordinates, round/rect hit testing, seat clearance, invalid bounds/types/IDs and unsupported parent geometry. The current GitHub workflow executes the Node geometry tests and PHP syntax lint, but still does not run PHPUnit.
- Scope is intentionally limited: custom polygon, curved and rotated section cut-outs, direct canvas resize handles, buyer preview behavior and WordPress/browser visual QA remain open.

## Validation limitations
Static lint and browser automation must be reported separately. No WordPress staging environment is connected, so do not deploy or modify the user's live site. No LatePoint or booking integration is in this task.


## SC-04 follow-up — direct cut-out positioning
- Selected rectangular sections now allow a cut-out to be dragged directly on the 2D canvas. Pointer movement is converted to normalized section coordinates and clamped inside the parent bounds.
- Each movement candidate is checked against the other cut-outs and linked seat footprints before it is applied; invalid candidates are ignored. Inspector numeric fields remain available for precise positioning.
- Direct cut-out resize handles and touch/keyboard/visual browser QA remain outstanding.


## SC-04 follow-up — cut-out drag precision
- Cut-out dragging now calculates each candidate from the original cut-out bounds and pointer-down position, rather than accumulating deltas from the last pointer event. This prevents rejected intermediate positions from causing pointer-drift and makes recovery into a valid region predictable.
- The actively dragged cut-out receives a dashed amber outline in the editor so its selection is visible.
- Browser/touch QA and direct cut-out resize handles remain outstanding.

- Direct cut-out resizing is now available from eight canvas handles (four corners and four edge midpoints). Resize candidates preserve a minimum normalized width/height, stay inside the parent section, and are accepted only when cut-out geometry and linked-seat clearance validation pass. The active cut-out handles are scoped to their owning section. Browser/touch QA remains required.


## SC-04 follow-up — direct cut-out resize handles
- Each selected rectangular-section cut-out now displays eight direct canvas resize handles: four corners and four edge midpoints. Handles are active only for the selected cut-out in its owning section.
- Dragging a handle computes a candidate from the original bounds and pointer-down coordinates, enforces a 0.01 minimum normalized width/height, and clamps the result within the parent section.
- Candidates are applied only after `cutoutsValid` and linked-seat footprint checks pass. Round cut-outs resize as ellipses using the resulting rectangular bounds.
- GitHub Actions passed for the current PR head (run 50918773369). This remains static/syntax and Node geometry validation; no WordPress runtime or browser/touch QA has been performed.
- Next: run actual browser/touch QA, add interaction-level tests where the harness permits, then begin SC-05 preview-first Hockey Arena import adapter. No direct import or schema bypass; preserve source-ID mapping and user-confirmed floor mapping.
