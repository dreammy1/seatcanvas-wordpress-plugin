# SeatCanvas task board

## Project status
**Approved direction:** Build a fully functional standalone SeatCanvas plugin first. LatePoint and all booking-platform integrations are deferred to the final phase. Plugin implementation has not yet started. The two detailed product specifications and standalone-first amendment are authoritative.

## Phase 1 — Standalone foundation
| ID | Priority | Status | Task | Acceptance evidence |
|---|---|---|---|---|
| SC-01 | P0 | Ready | Implement plugin bootstrap, namespaced structure, activation/deactivation, versioned migrations, canonical chart/revision schema, capabilities, REST skeleton, admin menu/shell, settings and smoke tests. | Clean WordPress install activates with LatePoint absent; only SeatCanvas-owned tables created; REST permission callbacks and input validation; draft and immutable published revision persistence; tests and report. |
| SC-02 | P1 | Blocked by SC-01 | Define and implement canonical chart JSON schema, stable IDs, validation and revision migrations. | JSON schema, fixtures, migration tests, stable-ID invariants. |
| SC-03 | P1 | Blocked by SC-01 | Implement chart CRUD/revision service, admin REST endpoints, ownership/capability checks and audit trail. | Unit/integration tests for create/edit/save/publish/rollback-as-new-revision. |
| SC-04 | P1 | Blocked by SC-01 | Establish automated WordPress test harness and coding standards. | Repeatable local setup, PHP lint, static checks, PHPUnit smoke tests. |

## Phase 2 — Editor core
| ID | Priority | Status | Task | Acceptance evidence |
|---|---|---|---|---|
| SC-10 | P0 | Planned | Build editor workspace shell: header, tool rail, canvas, category bar, contextual inspector, responsive property drawer. | Functional React/TypeScript UI and interaction tests. |
| SC-11 | P0 | Planned | Build 2D canvas selection, pan, zoom, grid, snapping, multi-select, lasso, undo/redo and autosave. | Browser tests and recovery tests. |
| SC-12 | P0 | Planned | Build floors, zones, sections, rows, individual seats, categories and stable-ID geometry editing. | Save/reload/edit tests; sold/held identity preservation tests. |
| SC-13 | P1 | Planned | Add tables, booths, GA, venue objects, wayfinding and accessibility tags. | Object inspector, buyer-safe serialization and accessibility tests. |
| SC-14 | P1 | Planned | Add bulk fill, capacity planner, row naming/numbering, cut-outs, geometry operations and shortcuts. | Boundary/capacity tests, one-step undo for bulk operations. |

## Phase 3 — Complete editor tools
| ID | Priority | Status | Task | Acceptance evidence |
|---|---|---|---|---|
| SC-20 | P1 | Planned | Original starter blocks and searchable template library. | Create/preview/duplicate/place/edit template tests. |
| SC-21 | P1 | Planned | Versioned JSON/SVG/DXF import/export with strict validation and unsupported-field reports. | Real fixtures, malicious/oversized input rejection, round-trip tests. |
| SC-22 | P1 | Planned | Private reference plans, buyer-visible media and plan tracing/seat detection assistance. | Access-control and media handling tests. |
| SC-23 | P1 | Planned | 3D editor inspection preview from canonical chart JSON. | 2D/3D stable-ID parity and WebGL fallback tests. |

## Phase 4 — Buyer 2D experience
| ID | Priority | Status | Task | Acceptance evidence |
|---|---|---|---|---|
| SC-30 | P0 | Planned | Public buyer-safe published-chart API and frontend 2D venue overview/drilldown. | No drafts/private fields exposed; API permission/privacy tests. |
| SC-31 | P0 | Planned | Seat detail card, filters, floor/zone navigation, selection dock and accessible seat list. | Keyboard, screen-reader and responsive browser tests. |
| SC-32 | P1 | Planned | Standalone selection/availability and shortcode/Gutenberg buyer preview. | Works without any booking plugin. |

## Phase 5 — Buyer 3D experience
| ID | Priority | Status | Task | Acceptance evidence |
|---|---|---|---|---|
| SC-40 | P1 | Planned | Lazy WebGL2 procedural venue, camera/touch controls, instanced geometry and culling. | Performance budgets and low-capability device fallback. |
| SC-41 | P1 | Planned | 3D seat picking, View-from-Here/panorama and URL view state. | Same seat IDs/selection as 2D; accessible alternatives. |

## Phase 6 — Standalone inventory and release
| ID | Priority | Status | Task | Acceptance evidence |
|---|---|---|---|---|
| SC-50 | P0 | Planned | Server-authoritative seat/GA inventory, expiring holds, idempotency and concurrency-safe all-or-none multi-seat holds. | Race tests, expiry, duplicate request and recovery tests. |
| SC-51 | P0 | Planned | Security, accessibility, performance, import fuzzing, responsive/E2E QA and installable ZIP. | Reviewed QA report; standalone suite passes with LatePoint absent. |

## Phase 7 — Final integrations (deferred)
| ID | Priority | Status | Task | Acceptance evidence |
|---|---|---|---|---|
| INT-01 | P2 | Deferred | LatePoint adapter and booking/payment lifecycle correlation. | Clean official package, supported-version matrix, isolated adapter tests. |
| INT-02 | P3 | Deferred | Other approved booking/form adapters. | Separate scope, API/version research and provider-specific tests. |

## Non-negotiable sequencing
- No LatePoint compatibility spike, package requirement, provider hooks or provider-specific schema during Phases 1–6.
- Standalone chart editing, 2D/3D preview, selection and SeatCanvas-owned inventory must work with LatePoint absent.
- 2D remains fully functional when WebGL is unavailable; 3D is progressive enhancement.
- The uploaded Hockey Arena JSON is a real-world import fixture, not proof of universal SeatLayer format support.
- Never mark a task complete without code, tests and evidence. Use task branches and PRs; never push directly to main.
