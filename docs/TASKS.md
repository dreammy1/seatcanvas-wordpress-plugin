# SeatCanvas task board

## Product direction
SeatCanvas is developed as a complete standalone WordPress plugin first. Do not add LatePoint or another booking integration until the standalone editor and buyer-facing 2D/3D experiences are functional and have passed QA.

## Current status
- SC-01 foundation, SC-02 canonical schema and SC-03 chart lifecycle/API are implemented on their dependency branches; review and WordPress runtime QA remain pending.
- SC-04 responsive 2D editor MVP is in progress on `feature/sc-04-2d-editor`.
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
