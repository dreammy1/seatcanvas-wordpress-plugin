# Next coding task: SC-02 canonical chart schema and validation

**Task ID:** SC-02  
**Status:** In progress  
**Branch:** `feature/sc-02-chart-schema`

## Objective

Define and enforce the canonical SeatCanvas chart document v1 used by the standalone editor, saved revisions, buyer-facing 2D renderer and 3D renderer. This contract must preserve stable seat identities and keep live inventory/provider state outside chart geometry.

## Scope

1. Define the canonical JSON document, required fields, geometry units, object types, relationships and versioning/migration policy.
2. Add a machine-readable JSON Schema.
3. Add a server-side PHP validator and route all chart draft creation/update through it.
4. Enforce document size/count limits, UUID uniqueness, supported object types, finite geometry and valid floor/zone/section/row/seat references.
5. Add tests for valid documents, stable seat ID preservation, duplicate IDs, invalid geometry and dangling references.
6. Update the task board and write a dated development report.

## Acceptance criteria

- The schema contract clearly separates chart geometry from live inventory, buyer selection, holds, price, orders and payment.
- IDs are stable across geometry/label/number changes; published revisions remain immutable.
- The JSON Schema and PHP validator agree on the documented required fields and supported types.
- Invalid documents are rejected before a revision is written.
- Valid documents preserve supplied stable IDs exactly.
- Unit/integration tests cover success and rejection cases.
- No LatePoint or other booking integration code is added.
- The report states exactly which checks were run and which remain Not run.

## Out of scope

Do not build the visual editor, template library, SeatLayer compatibility claim, buyer picker, 3D renderer, inventory holds or LatePoint adapter in this task. Do not merge any pull request. Do not change the approved standalone-first product direction.

## Next task after SC-02

SC-03: complete the standalone chart/floor/zone/section data model, ownership/capability rules and editor-facing REST API contract.
