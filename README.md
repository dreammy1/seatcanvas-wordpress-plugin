# SeatCanvas — WordPress Seat Chart Builder

![SeatCanvas premium 3D logo mark](assets/seatcanvas-logo-mark-3d.png)

SeatCanvas is a standalone-first WordPress plugin for creating reusable seating charts and delivering accessible buyer-facing 2D/3D seat previews and selection. The editor, chart lifecycle, buyer preview and SeatCanvas-owned inventory must work without any booking plugin. LatePoint integration is deferred to the final project phase.

## Current implementation status

The SC-01 foundation branch adds the plugin bootstrap, versioned plugin-owned database tables, administrator capabilities, chart draft/revision persistence, an initial admin dashboard/settings page, authenticated REST routes and WordPress integration tests. Static PHP syntax and Composer checks have passed. WordPress activation/runtime and PHPUnit have not yet been executed because no isolated WordPress test environment is connected. The visual editor, buyer picker, inventory/holds and 3D renderer are subsequent phases.

## Install and development

- The plugin entry point is `seatcanvas.php` at the repository root.
- Requires WordPress 6.2+ and PHP 7.4+.
- Install by placing the repository contents in `wp-content/plugins/seatcanvas/` and activating SeatCanvas in WordPress.
- Deactivation preserves all SeatCanvas data. No destructive uninstall routine is included.
- Install development dependencies with `composer install`.
- Configure the WordPress PHPUnit test suite and set `WP_TESTS_DIR`, then run `composer test`.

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

- `assets/seatcanvas-logo-mark-3d.png` — primary transparent 3D symbol.
- `assets/seatcanvas-logo-mark-compact.png` — compact transparent app/icon variant.

Both are symbol marks without generated lettering. Render the exact `SeatCanvas` wordmark as normal text.

## Working agreement

Work on task-specific branches, run relevant checks, write dated development reports, push branches and open pull requests. Never commit credentials, WordPress configuration, private customer data, or vendor plugin archives. Do not push directly to `main`.

The final plugin license has not been selected. No license file or distribution terms are implied by this repository.
