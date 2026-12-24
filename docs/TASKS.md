# SeatCanvas task board

## Current direction — 2026-12-24

LatePoint is the first integration target. The ledger, independent price
configuration, link draft settings and venue JSON conversion are in development
on `feature/reservation-contract-import`. Booking enforcement is not active.
See [the integration contract](latepoint-integration.md),
[venue conversion](import/venue-conversion.md) and [next task](NEXT_CODING_TASK.md).
The older SC status entries below are historical checkpoints.

## Product direction
SeatCanvas is developed as a complete standalone WordPress plugin first. Do not add LatePoint or another booking integration until the standalone editor and buyer-facing 2D/3D experiences are functional and have passed QA.

## Current status
- SC-01 foundation, SC-02 canonical schema and SC-03 chart lifecycle/API are implemented on their dependency branches; review and WordPress runtime QA remain pending.
- SC-04 responsive 2D editor is in progress in PR #6; current branch adds polygon vertex/transform editing, contextual inspectors, tables/booths and the first canonical General Admission object.
- User's PDF requirements and Hockey Arena JSON fixture are now available and are the editor/renderer acceptance references.
- Buyer 2D, inventory/holds, 3D and integration phases are not yet implemented.

## Standalone backlog
| ID | Priority | Status | Scope |
|---|---|---|---|
| SC-01 | P0 | PR open / QA pending | Plugin bootstrap, owned tables, capabilities, chart/revision repository, REST foundation. |
| SC-02 | P0 | Implemented / QA pending | Canonical chart schema v1, stable IDs and validator. |
| SC-03 | P0 | Implemented / QA pending | Ownership, chart lifecycle, REST CRUD and concurrency-safe revisions. |
| SC-04 | P0 | In progress | Responsive 2D editor, state history, canvas, floors/zones/sections, object tools, inspector, save/publish. |
| SC-05 | P1 | Planned | Templates, import preview, JSON/SVG/DXF import and export, source fixture compatibility. |
| SC-06 | P0 | Planned | Buyer-facing 2D seat preview/selection, accessibility and public read API. |
| SC-07 | P1 | Planned | Lazy-loaded WebGL2 3D renderer sharing chart IDs with 2D. |
| SC-08 | P0 | Planned | Standalone inventory/temporary holds, authoritative state and concurrency-safe selection. |
| SC-09 | P0 | Planned | Security, accessibility, performance, upgrade and release hardening. |
| INT-01 | Final phase | Deferred | LatePoint adapter only after standalone product acceptance. |
| INT-02 | Later | Deferred | Other booking platform adapters after independent contracts. |

## SC-04 acceptance checklist
- [ ] Editor header, chart selector, draft state, save and publish gate.
- [ ] Responsive tool rail and 2D canvas with pan/zoom/fit.
- [ ] Floor and zone management; section drawing with stable IDs.
- [ ] Rows and seats with stable IDs; move/select/duplicate/delete.
- [ ] Contextual inspector and keyboard operations.
- [x] Initial General Admission geometry tool, capacity/accessible-capacity and per-order limits with canonical schema/validator checks.
- [ ] Buyer-side GA availability, live capacity enforcement, holds and accessible allocation (SC-06/SC-08).
- [ ] Undo/redo and safe autosave using expected revision; HTTP 409 conflict protection.
- [ ] Requirements traceability to `docs/product/editor-designer-panel-requirements.md`.
- [ ] Hockey Arena fixture compatibility assessment and preservation test.
- [ ] Browser E2E, keyboard/touch and WordPress runtime tests before claiming complete.

## Delivery order
Standalone 2D editor → templates/import/export → buyer 2D → inventory/holds → 3D → hardening → LatePoint final integration. A passing lint run or open PR does not establish product completion.


## SC-04 follow-up — floor/zone safety
- Added floor rename and guarded empty-floor deletion; at least one floor must remain.
- Added zone creation, rename and guarded deletion; zones referenced by sections cannot be deleted.
- Individual seat deletion now removes the seat ID from its parent row's `seat_ids` collection.
- CI runs 50846859401 and 50846867566 passed PHP syntax, Node syntax and Composer validation. Seat-reference fix commit 53bc3836cee6e0a05e61f630ce75e76a9fa2b411 is queued in run 50846941518.
- This remains static validation only; WordPress runtime, PHPUnit and browser interaction tests remain outstanding.


## SC-04 follow-up — General Admission contract
- Added `general_admission` as an additive schema-v1 geometry type with required positive integer `capacity`, optional `accessible_capacity`, `min_per_order`, `max_per_order` and `entry_label`.
- PHP validator rejects missing/invalid capacity, accessible capacity above total capacity, invalid party limits and reversed min/max values.
- Editor now places GA areas (G shortcut), renders capacity labels and exposes capacity/category/entry/party-size inspector fields. Reducing capacity clamps the related configured limits.
- GA capacity is design-time only; live remaining inventory and temporary holds are explicitly reserved for the inventory/API layer.
- WordPress runtime and browser tests remain outstanding.


## SC-04 follow-up — aisle and entrance geometry
- Added aisle placement with an editable width that stays synchronized with the object's geometry.
- Added entrance markers with gate/door/accessible type and public-facing label fields.
- These are chart geometry/editor tools only; public routing and buyer-side accessibility flows remain later acceptance work.


## SC-04 follow-up — rotated geometry and aisle thickness
- Rectangular object hit testing now inverse-rotates the pointer into object-local coordinates, so a rotated aisle, entrance, booth or stage remains selectable in its visible footprint.
- Resize handles now follow the rotated rectangle corners; resize coordinates are converted back into local geometry space.
- Aisle width edits now change the aisle's thickness dimension (geometry.height) while preserving its longitudinal run length.
- This is code-level geometry work; visual browser QA is still required, especially for touch handles and unusual rotations.


## SC-04 follow-up — bulk repeat rows
- Added a Repeat row inspector action for a selected row, with a bounded copy count (1–20) and configurable vertical spacing.
- Each generated row receives a new UUID; its cloned seats receive new UUIDs and updated row_id references while preserving seat labels/numbers, category and other row/seat settings.
- The operation is one undo checkpoint and uses the existing autosave path. It does not yet preview collisions or repeat in arbitrary directions.
- GitHub Actions run 50853391671 passed PHP lint, JavaScript syntax validation and Composer manifest validation. Browser interaction and WordPress runtime checks remain outstanding.


## SC-04 follow-up — validation parity and bulk fill
- Expanded the live validation chip to check canonical schema-v1 UUIDs, required floor/zone/section names, supported object types, finite geometry, nonnegative dimensions, capacity and General Admission constraints, valid references, and linked row/table seat references. Editor-specific readiness checks and category/seat-number warnings remain visible.
- Added a rectangular-section bulk-fill action with bounded row/seat counts and spacing, fit checks, confirmation, fresh UUIDs, linked row/seat references and inherited section category.
- Polygon-section bulk fill is deliberately blocked until boundary-aware placement preview is implemented; the current bulk-fill action does not claim to fit seats inside arbitrary polygons.
- Automated CI is pending for this commit. Static CI does not replace PHPUnit, WordPress runtime or browser interaction tests.


## SC-04 follow-up — polygon-aware section fill
- Added a shared, pure geometry module for polygon bounds, point containment, edge clearance and row placement; the editor loads it before the main editor script.
- Bulk fill now supports polygon sections as well as rectangles. Each proposed seat center must remain inside the polygon with a conservative clearance sufficient for the 16×16 seat footprint.
- Scanline placement handles tapered and concave boundaries; a row that cannot fit is rejected before any chart mutation.
- Batch creation is bounded by the canonical 10,000-object limit, avoids same-floor seat-footprint collisions using rotation-aware AABBs (including diagonal overlaps), uses fresh UUIDs, preserves section/category/floor links and remains a single undo checkpoint.
- Added Node tests for rectangular polygon placement, concave-boundary rejection, degenerate/invalid inputs, diagonal seat overlap and rotated seat footprints. All four tests passed in a local Node 22 run.
- CI workflow now runs `node --test tests/js/*.test.js` alongside PHP/JS syntax and Composer checks. WordPress runtime, browser E2E, touch and visual QA remain outstanding.


## SC-04 follow-up — PDF-aligned editor tools and schema extensions
- Reorganized the tool rail to match the PDF's selection, sections, seating, venue/wayfinding and tagging groups.
- Implemented shortcuts V/C/M/A/H+Space/O/R/T/B/G/F/X/W/P/Y/N, Help (?) and Quick search (Ctrl+K). Trace from plan (K) is intentionally disabled and reports its missing secure private reference-plan upload/tracing dependency.
- Added seat-select, select-similar, rectangular brush selection, category painting, seat-type tagging, focal-point placement, wayfinding marker placement and step-free route line drawing.
- Added chart-owned `pluginExtensions` schema and server validation for focalPoint, sections3D and per-seat attributes; added `wayfinding` as a typed chart object, including minimum two-point step-free routes.
- Section inspector exposes the PDF's Flat 0°, Gentle 8°, Stadium 22° and Steep 30° presets, 0–45° slope, tier 0–3 and explicit or automatic front elevation.
- Added editor-side validation for all extension and wayfinding fields, basic renderer tags/markers, Help shortcut rows and accessible modal focus handling.
- Added PHPUnit regression cases for extension round-trip, unknown seat UUIDs, invalid slope, incomplete step-free routes and null pluginExtensions. PHPUnit is not currently run by CI because no WordPress test bootstrap is connected.
- This is editor/schema groundwork only. No buyer-side 3D renderer, panorama ingest, route solver, private plan uploader or 360 media pipeline has been implemented.


## SC-04 follow-up — rectangular section curves
- Added an optional schema-v1 section `curve` value bounded from -100 to 100; PHP and live editor validators reject null, non-finite and out-of-range values.
- Added pure sampled section-boundary geometry. Positive values bow top/bottom edges outward; negative values bow them inward; zero retains the rectangle.
- The editor curve slider updates the rendered section boundary. Section hit-testing and bulk-fill use the same sampled boundary so filled seats stay inside the actual curved outline with the existing seat-footprint clearance.
- Polygon sections continue using explicit vertices and point editing; the rectangle curve slider is disabled for custom polygons rather than silently ignoring their points.
- Added Node tests for positive/negative curves, bounds and boundary-aware bulk fill, plus PHPUnit regression fixtures for curve endpoints/null/out-of-range values. PHPUnit remains unexecuted in CI.

## SC-04 follow-up — rectangular and round section cut-outs
- Added schema-v1 geometry.cutouts for up to 50 normalized rectangular or round holes inside a rectangular section. Every cut-out has a globally unique UUID and positive bounds contained within its parent.
- PHP and editor validation reject malformed/unknown fields, duplicate IDs, overlapping or out-of-bounds holes, unsupported parent geometry (custom polygon, curved or rotated section), and cut-outs that intersect linked seat footprints.
- The editor inspector can add/remove rectangular and round cut-outs. Canvas rendering uses an even-odd fill so the holes are visibly empty; section hit-testing ignores the hole area.
- Bulk fill preflight checks each proposed seat footprint against cut-outs. Adding a hole also avoids preset positions occupied by linked seats. Rotation and curve editing are disabled while holes exist.
- Node geometry tests and PHPUnit regression cases cover normalized coordinates, round/rect hit testing, seat clearance, invalid bounds/types/IDs and unsupported parent geometry. The current GitHub workflow executes the Node geometry tests and PHP syntax lint, but still does not run PHPUnit.
- Scope is intentionally limited: custom polygon, curved and rotated section cut-outs, freeform drag/resize, buyer preview behavior and WordPress/browser visual QA remain open.
