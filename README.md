# SeatCanvas — WordPress Seat Chart Builder

![SeatCanvas 3D brand mark](assets/admin/seatcanvas-brand-mark.png)

SeatCanvas is a standalone-first WordPress plugin for creating reusable seating charts and delivering accessible buyer-facing 2D/3D seat previews and selection. The editor, chart lifecycle, buyer preview and SeatCanvas-owned inventory must work without any booking plugin. LatePoint integration is deferred to the final project phase.

## Current implementation status

The standalone foundation, canonical chart schema/lifecycle, responsive 2D editor and geometry editing are in place. The first buyer 2D/3D preview vertical slice is being developed on `feature/sc-07-buyer-3d-experience` and is not yet merged: it adds a published-chart buyer shortcode, a buyer-safe public REST projection, a 2D-first map, a lazy-loaded local Three.js renderer, shared canonical-seat selection, floor/zone/accessibility filters and a selected-seat preview tray. It is not yet a production booking flow: server-authoritative inventory, holds, pricing, checkout, full venue-model fidelity and browser/WordPress runtime QA remain open.

## Install and development

- The plugin entry point is `seatcanvas.php` at the repository root.
- Requires WordPress 6.2+ and PHP 7.4+.
- Install by placing the repository contents in `wp-content/plugins/seatcanvas/` and activating SeatCanvas in WordPress.
- Deactivation preserves all SeatCanvas data. No destructive uninstall routine is included.
- Install development dependencies with `composer install`.
- Configure the WordPress PHPUnit test suite and set `WP_TESTS_DIR`, then run `composer test`.

## Buyer preview

On the SC-07 feature branch, a published chart can be displayed with:

```text
[seatcanvas_buyer chart="123"]
```

Replace `123` with the published SeatCanvas chart ID. The shortcode starts in 2D and loads the 3D renderer only when the buyer switches to 3D. Selection is a preview only; authoritative availability, event pricing, holds and checkout are not connected yet. See the [3D buyer implementation specification](docs/product/seatcanvas-3d-buyer-implementation.md) for current scope and QA gates.

## Product specifications

- [Standalone-first roadmap amendment](docs/standalone-roadmap-amendment.md) — authoritative phases, boundaries and acceptance gates.
- [Editor Designer Panel specification](docs/editor-designer-panel-plan.md) — editor workspace, tools/shortcuts, inspectors, geometry, categories, accessibility, templates, import/export and lifecycle.
- [Frontend Buyer 2D/3D specification](docs/frontend-3d-buyer-ux-plan.md) — buyer map, responsive HUD, 3D progressive enhancement, seat details, selection, accessibility and performance.
- [Bengali development plan](docs/seatcanvas-wordpress-plugin-development-plan-bn.md) — original product/technical plan, subject to standalone-first amendment.

## Canonical chart data

The editor and buyer renderers share the versioned chart contract in [canonical chart schema v1](docs/architecture/canonical-chart-schema-v1.md) and its [machine-readable JSON Schema](schemas/seatcanvas-chart-v1.schema.json). Live inventory, holds, purchases and payment data are deliberately excluded from chart geometry.

## Project workflow

- [Coding agent instructions](AGENTS.md)
- [Project manager instructions](PROJECT_MANAGER_AGENT.md)
- [Task board](docs/TASKS.md)
- [Next coding task](docs/NEXT_CODING_TASK.md)
- [Development and QA report conventions](reports/README.md)

## Brand assets

- `assets/admin/seatcanvas-brand-mark.png` — optimized 192px admin symbol used in the WordPress menu, admin headers, editor loading state and product footer. The full-size source PNG files were removed from the distributable plugin to keep the installer lean. Render the `SeatCanvas` wordmark as normal text.

## Working agreement

Work on task-specific branches, run relevant checks, write dated development reports, push branches and open pull requests. Never commit credentials, WordPress configuration, private customer data, or vendor plugin archives. Do not push directly to `main`.

The final plugin license has not been selected. No license file or distribution terms are implied by this repository.
