# Standalone-first roadmap amendment

For the focused SeatCanvas product plan, see
[SeatCanvas core product development roadmap](seatcanvas-core-roadmap.md).
The existing commercial platform owns subscriptions, billing and tenant management.

> **2026-12-24 owner update:** LatePoint is now the first integration target.
> The standalone editor and preview remain independent. The reservation
> contract, link setup and import work can proceed before the remaining
> standalone release gates. See [LatePoint integration](latepoint-integration.md)
> and [the current task](NEXT_CODING_TASK.md). The historical phases below
> describe the earlier sequencing.

**Approved product direction:** SeatCanvas is developed and released as a fully standalone WordPress plugin first. LatePoint integration is postponed to the final phase. LatePoint is not a dependency, activation requirement, blocker, or acceptance criterion for standalone development.

## Authoritative detailed specifications
- [Editor Designer Panel](editor-designer-panel-plan.md): full editor shell, tool rail and shortcuts, contextual inspector, sections/floors, rows/seats, tables/booths/GA, venue objects, wayfinding, accessibility, bulk generation, templates, import/export, media, chart lifecycle and acceptance criteria.
- [Frontend Buyer 2D/3D Experience](frontend-3d-buyer-ux-plan.md): buyer 2D map, navigation, responsive HUD, 3D progressive enhancement, seat card, selection dock, View-from-Here, panorama, filters, API/privacy, accessibility, performance and acceptance criteria.

These specifications carry forward the user's requested features. SeatCanvas must use original branding, design, code and assets. Vendor-specific facts in the source audit are not assumptions about SeatCanvas internals.

## Standalone scope
- Installable plugin package, bootstrap, activation/deactivation/uninstall, migrations, capabilities, settings, audit trail and admin navigation.
- Canonical versioned chart JSON and immutable published revisions shared by editor, buyer 2D and buyer 3D.
- Full editor and inspector described in the editor specification.
- Buyer 2D and 3D preview/selection described in the buyer specification, with a complete 2D fallback.
- SeatCanvas-owned chart, inventory, temporary holds, public buyer-safe API, Gutenberg block and shortcode.
- Security, concurrency, accessibility, performance, responsive and import-abuse testing.
- No LatePoint, booking plugin, payment gateway or external ticketing service required.

## Revised phases and gates

| Phase | Scope | Exit gate |
|---|---|---|
| 1 — Standalone foundation | Plugin bootstrap, namespace, migrations, canonical chart/revision schema, capabilities, REST skeleton, admin shell, settings, tests. | Clean WordPress install activates without LatePoint; migrations and permission tests pass. |
| 2 — Editor core | 2D canvas, chart lifecycle, selection/pan/zoom, floors/zones/sections/rows/seats, categories, inspectors, undo/redo, autosave, validation and publish. | Create/edit/save/reload/validate/publish; stable seat IDs preserved. |
| 3 — Complete editor | Tables, booths, GA, venue objects, wayfinding, accessibility, geometry, bulk fill, templates, import/export, tracing, media, 3D editor preview. | Every specified tool has functional tests and unsupported import fields are reported. |
| 4 — Buyer 2D | Public buyer-safe API, venue overview/drilldown, seat card, filters, selection dock, mobile HUD and accessible seat list. | Complete desktop/mobile/keyboard buyer path without any booking plugin. |
| 5 — Buyer 3D | Lazy WebGL2 scene, procedural venue, camera/touch controls, stable-ID picking, View-from-Here/panorama, URL state and performance controls. | 2D/3D parity; 2D remains complete when WebGL is unavailable. |
| 6 — Standalone inventory and release | Server-authoritative holds, expiry, idempotency, concurrency-safe multi-seat operations, revision pinning, security/accessibility/performance/E2E hardening, docs and installable ZIP. | Standalone acceptance suite passes with LatePoint absent. |
| 7 — Final integration | LatePoint adapter, provider lifecycle correlation, booking/payment mapping and supported-version tests. | Adapter is isolated; standalone core remains functional when adapter is absent/disabled. |

## Sequencing and architecture rules
1. Do not perform LatePoint compatibility spikes or require a LatePoint ZIP during Phases 1–6.
2. Do not add provider-specific hooks, columns or workflow assumptions to the standalone core. Provider integrations live in isolated adapters and their own mapping layer.
3. The standalone buyer preview is not checkout, payment processing or ticket issuance.
4. 2D is the complete baseline. 3D is progressive enhancement and cannot block authoring or buyer selection.
5. The uploaded Hockey Arena JSON is a real-world sample for schema/import tests; it does not prove universal SeatLayer compatibility. Use versioned adapters, strict validation and explicit unsupported-field reports.
6. A phase is complete only with working code, automated tests and relevant desktop/mobile/browser evidence. Mark unavailable checks Not run.
7. Never push directly to main. Use task branches and pull requests.

## Next task
**SC-01 — Standalone foundation architecture and plugin skeleton.** Implement only Phase 1: plugin bootstrap, namespaced structure, activation/deactivation, versioned migrations, chart/revision schema, capability model, REST namespace skeleton with permission callbacks and validation, admin menu/shell, settings and smoke tests. Do not build LatePoint integration.

### Acceptance criteria
- Activates on clean supported WordPress with LatePoint absent.
- Creates only SeatCanvas-owned tables and records schema version.
- Admin routes/screens enforce explicit capabilities.
- REST routes define permission callbacks and validate/sanitize input.
- Draft chart and immutable published revision can be persisted.
- Tests prove activation and core behavior with LatePoint absent.
- Report exact commands/results; browser/E2E checks not run unless actually executed.
