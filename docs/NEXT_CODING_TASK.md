# Next coding task: SC-01 — Standalone SeatCanvas foundation

**Task ID:** SC-01  
**Priority:** P0  
**Status:** Ready  
**Branch:** `feature/sc-01-standalone-foundation` (create from current approved base)  
**Scope authority:** `docs/standalone-roadmap-amendment.md`, `docs/seatcanvas-wordpress-plugin-development-plan-bn.md`, `AGENTS.md`.

## Objective
Implement the first installable standalone SeatCanvas WordPress plugin foundation. LatePoint and all other booking integrations are explicitly out of scope and must not be required for activation or tests.

## Allowed scope
1. Establish plugin bootstrap, unique namespace/prefix, constants, autoloading or explicit module loading.
2. Add activation/deactivation hooks and versioned, idempotent migrations using SeatCanvas-owned tables only.
3. Define the initial canonical chart and immutable published-revision persistence model.
4. Register explicit capabilities and protect admin pages/actions.
5. Register a `seatcanvas/v1` REST namespace skeleton. Every route must define a permission callback and validate/sanitize inputs.
6. Add the WordPress admin menu and a functional foundation/settings shell.
7. Add smoke tests and developer setup instructions.
8. Add a dated development report under `reports/development/`.

## Acceptance criteria
- Plugin installs and activates on a clean supported WordPress site with LatePoint absent.
- Activation creates only SeatCanvas-prefixed tables and records the schema version.
- Re-running migrations is safe and does not destroy chart data.
- Admin page and write actions enforce SeatCanvas capabilities.
- Every REST route has a permission callback; input is validated and output is appropriately escaped.
- A chart draft can be saved and a published revision is immutable.
- Deactivation does not delete user data. Uninstall/data-retention behavior is explicit and conservative.
- Automated tests prove the standalone foundation works without LatePoint.
- Exact commands and results are recorded; browser/E2E tests are marked Not run unless actually executed.

## Prohibited
- No LatePoint code, hooks, classes, tables, package, or compatibility prototype.
- No booking/payment/ticketing implementation.
- No hardcoded credentials, secrets, private customer data or vendor archives.
- No direct push to `main`; use a task branch and pull request.
- Do not claim features are complete if they are only UI placeholders.

## Required delivery
- Working code and tests.
- Updated task board with evidence-based status.
- `reports/development/YYYY-MM-DD-sc-01-standalone-foundation.md`.
- Commit on task branch and pull request; do not merge.
