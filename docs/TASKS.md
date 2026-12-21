# SeatCanvas task board

## Project direction

Build SeatCanvas as a complete standalone WordPress plugin first. Do not add LatePoint, another booking plugin, checkout, payment or ticketing integration until the standalone editor and buyer-facing 2D/3D experiences are functional and have passed their own QA gates. This current user-approved direction overrides the earlier Phase 0 sequencing that placed LatePoint compatibility work first.

## Current implementation status

- SC-01 foundation implementation is available on `feature/sc-01-standalone-foundation`; its PR is open and requires independent WordPress runtime QA before merge.
- SC-02 canonical chart schema and validator are implemented on `feature/sc-02-chart-schema`; PR #3 is open and runtime QA is pending.
- SC-03 chart ownership, lifecycle REST API and revision concurrency are implemented on `feature/sc-03-chart-api`; PR review and WordPress runtime QA are pending.
- Full visual editor, templates/importer, buyer picker, 3D renderer and inventory/holds are not yet implemented.
- No LatePoint integration has been started.

## Standalone-first backlog

| ID | Priority | Status | Task | Acceptance evidence |
|---|---|---|---|---|
| SC-01 | P0 | PR open; QA pending | Plugin bootstrap, plugin-owned tables, capabilities, chart/revision repository, initial admin shell and authenticated REST foundation. | PR review plus clean WordPress activation, migration, permission and draft/publish tests. |
| SC-02 | P0 | Implemented; PR/QA pending | Canonical chart JSON schema v1, stable IDs, geometry contract, structural/reference validator and validation fixtures. | Schema document, machine-readable JSON Schema, PHP validator tests and documented migration/version rules. |
| SC-03 | P0 | Implemented; PR/QA pending | Chart/floor/zone/section document lifecycle, owner-scoped access, capability checks, REST CRUD, duplicate/archive and concurrency-safe revisions. | API contract, ownership/concurrency tests authored, CI and disposable WordPress runtime QA. |
| SC-04 | P0 | Planned | Functional responsive 2D editor MVP: canvas, selection, pan/zoom, floor/section, shapes, rows/seats, inspector, undo/redo, save/publish. | Browser E2E, keyboard/touch checks, persistence tests and responsive evidence. |
| SC-05 | P1 | Planned | Original starter templates, duplicate/clone, import preview and export pipeline. | Template CRUD tests, import validation, unsupported-field report and round-trip fixtures. |
| SC-06 | P0 | Planned | Buyer-facing 2D seat preview/selection foundation, accessible seat list and non-WebGL path. | Anonymous/public endpoint privacy tests, keyboard/screen-reader and mobile E2E. |
| SC-07 | P1 | Planned | Buyer-facing 3D rendering and synchronized 2D/3D selection using identical stable IDs. | WebGL/browser matrix, 2D fallback, performance and interaction tests. |
| SC-08 | P0 | Planned | Standalone inventory/temporary holds, server-authoritative state and concurrency-safe multi-seat selection. | Race tests, expiry, all-or-none holds, idempotency and privacy/security tests. |
| SC-09 | P0 | Planned | Standalone security, accessibility, performance, upgrade and release hardening. | Independent QA report and all release acceptance gates passed. |
| INT-01 | Final phase only | Deferred by user direction | LatePoint Events adapter and seat-selection flow. | Separate approved integration plan, supported-version matrix and tested event/order/paid-registration/cancel/refund correlation. |
| INT-02 | Later | Deferred | Other booking/form adapters such as Booknetic, Amelia and Jet Appointment. | Separate adapter contracts and compatibility evidence. |

## Deferred discovery items

- SeatLayer published-chart export compatibility remains unverified until the user supplies a real export fixture. It must be handled as a standalone importer task, not as a blocker to the core editor.
- Plugin slug, final supported WordPress/PHP matrix and license need a separate decision. Do not add a license file or publish distribution terms without approval.
- LatePoint version/hook research is deferred until the final integration phase.

## Delivery phases

1. Standalone foundation and canonical schema.
2. 2D editor and chart lifecycle.
3. Templates and import/export.
4. Buyer-facing 2D experience.
5. Standalone inventory and holds.
6. Buyer-facing 3D experience.
7. Security, accessibility, performance and release QA.
8. LatePoint integration (final phase).

A task is complete only when its acceptance criteria are supported by implementation and test evidence in a QA report. A merged PR or passing PHP lint alone does not establish functional completion.
