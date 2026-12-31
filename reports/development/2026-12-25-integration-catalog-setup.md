# Development report: Integration catalog and LatePoint link setup

- Date: 2026-12-25
- Branch: `feature/integration-catalog-setup`
- Task: Integration product cards, activation and guided link configuration
- Environment: PHP 8.3, Node.js, Playwright Chromium. WordPress and LatePoint runtime acceptance remains unverified.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| LatePoint card with price, activation and enable/disable controls | Implemented | `Integrations` |
| Booknetic, Amelia and CredoQ coming-soon cards | Implemented | Disabled controls in catalog |
| Conditional setup and reservation menu items | Implemented | `Admin::register_menu` |
| LatePoint sidebar named Seat Canvas | Implemented | `LatePoint_Bridge::menu` |
| Service/event selection, published charts and category price rows | Implemented | `LatePoint_Setup` and pricing editor |
| Currency, confirmation email template and limits | Implemented as draft configuration | Link save handler |
| Booking enforcement and email delivery | Not tested / gated | Provider lifecycle verification is still required |

## Changes

- Added development-only activation state. The test code is `sml_1234`. Replace this with verified license-server integration before commercial release. Buy now points to `#` as requested.
- Added a responsive integration catalog and upcoming cards.
- Added guided link creation and editing, with target-specific prices and server-side validation. Each selected target gets its own draft binding pinned to a published chart revision.
- Stored confirmation email templates with the draft links. No email is sent by this setup workflow.
- Added the admin asset directory to the milestone packaging workflow.
- Existing legacy setup switches do not grant activation. An administrator must activate the add-on once after upgrading.

## Checks run

| Command or test | Result | Notes |
|---|---|---|
| PHP lint for bootstrap and includes | Pass | PHP 8.3 |
| `node --check assets/admin/latepoint-setup.js` | Pass | Syntax |
| `php tests/integration-catalog.php` | Pass | Isolated activation state and price validation |
| `php tests/latepoint-compatibility.php` | Pass | Isolated compatibility checks |
| `npm.cmd run test:unit` | Pass | 102 tests |
| `npm.cmd run test:e2e -- --grep "per-target pricing"` | Pass | Chromium with synthetic form fixture |
| `git diff --check` | Pass | Whitespace |
| WordPress Playground acceptance | Blocked | Local server returned HTTP 502 during startup |
| Real LatePoint booking and email delivery | Not run | Adapter lifecycle is gated |

## Known gaps and risks

- The hardcoded activation code is for testing only. It provides no commercial license protection.
- LatePoint availability is detected from its active bootstrap and public models without a fixed version check. This does not guarantee that every later version preserves the reviewed hooks.
- A saved link remains a draft and cannot enforce seat selection or deliver confirmation mail until the provider lifecycle is verified.
- Bulk saves validate all targets first. A database failure during subsequent per-target writes can leave a partial save, which the UI reports.
- Real LatePoint service/event enumeration, WordPress admin rendering, mobile acceptance and live staging behavior need verification in an authenticated installation.

## Next suggested task

Verify the LatePoint lifecycle and pricing contract in the installed runtime, then connect confirmed reservations to idempotent email delivery and replace the development activation code with server verification.
