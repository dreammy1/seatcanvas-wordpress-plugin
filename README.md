# SeatCanvas — WordPress Seat Chart Builder

![SeatCanvas premium 3D logo mark](assets/seatcanvas-logo-mark-3d.png)

SeatCanvas is being developed as a standalone WordPress plugin for reusable seating charts and accessible buyer-facing 2D/3D seat experiences. The standalone plugin is built first. LatePoint and other booking integrations are deferred until the final project phase and are not required to install, activate, or use the standalone core.

## Current implementation status

The first foundation branch includes the plugin bootstrap, versioned plugin-owned database tables, administrator capabilities, chart draft/revision persistence, an initial admin dashboard/settings page, authenticated REST routes and WordPress integration tests. The full visual editor, buyer picker, inventory/holds and 3D renderer are not implemented yet.

## Install and development

- The plugin entry point is seatcanvas.php at the repository root.
- Requires WordPress 6.2+ and PHP 7.4+.
- Install by placing the repository contents in wp-content/plugins/seatcanvas/ and activating SeatCanvas in WordPress.
- Deactivation preserves all SeatCanvas data. No destructive uninstall routine is included.
- Install development dependencies with composer install.
- Configure the WordPress PHPUnit test suite and set WP_TESTS_DIR, then run composer test.

## Canonical chart data\n\nThe editor and buyer renderers share the versioned chart contract in [canonical chart schema v1](docs/architecture/canonical-chart-schema-v1.md) and its [machine-readable JSON Schema](schemas/seatcanvas-chart-v1.schema.json). Live inventory, holds, purchases and payment data are deliberately excluded from chart geometry.\n\n## Project documentation

- [Bengali development plan](docs/seatcanvas-wordpress-plugin-development-plan-bn.md)
- [Coding agent instructions](AGENTS.md)
- [Project manager instructions](PROJECT_MANAGER_AGENT.md)
- [Task board](docs/TASKS.md)
- [Next coding task](docs/NEXT_CODING_TASK.md)
- [Development and QA report conventions](reports/README.md)

## Brand assets

- assets/seatcanvas-logo-mark-3d.png — primary transparent 3D symbol.
- assets/seatcanvas-logo-mark-compact.png — compact transparent app/icon variant.

Both files are symbol marks without generated lettering. Render the exact SeatCanvas wordmark as normal text in product interfaces and documentation.

## Working agreement

Implementation work uses task-specific branches and pull requests. Run available checks, record exact results in a dated report, and request review before merging. Do not commit credentials, WordPress configuration, private customer data, or vendor plugin archives.

The final plugin license has not been selected. No license file or distribution terms are implied by this repository.
