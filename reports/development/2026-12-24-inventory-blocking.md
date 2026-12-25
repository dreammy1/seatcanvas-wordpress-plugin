# Development report: Inventory blocking and seat suggestions

- Date: 2026-12-24
- Branch: `feature/latepoint-inventory-controls`
- Base: PR #27
- Environment: PHP and Node CLI. WordPress database and LatePoint runtime were not started.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Block and unblock seats by occurrence | Implemented | Admin forms and reservation service |
| Exclude blocked seats from holds | Implemented | Shared inventory query and binding lock |
| Suggest adjacent seats | Pass for isolated algorithm | `php tests/seat-selection.php` |
| Database overlap tests | Not run | WordPress test database unavailable |
| Mandatory LatePoint booking flow | Incomplete | Links remain drafts |

## Changes

Added a block table and schema migration, admin block controls, availability
queries and contiguous seat suggestions. Blocks use the same binding lock and
overlap rules as reservations. Suggestions are snapshots and must be held before
they can be sold. Link changes and deletion are prevented while blocks exist.

## Checks run

| Command | Result |
|---|---|
| `php tests/seat-selection.php` | Pass |
| `php tests/latepoint-compatibility.php` | Pass |
| `php -l` on changed PHP files | Pass |
| `npm.cmd run test:unit` | Pass, 87 tests |
| `git diff --check` | Pass |
| WordPress PHPUnit reservation tests | Not run, requires configured WordPress test database |

## Remaining work

Implement and verify the LatePoint booking step, session ownership, pricing,
order correlation, confirmation, cancellation, reassignment and rescheduling.
The integration toggle continues to enable administration only. Run concurrent
InnoDB and real LatePoint checkout tests before enabling links.
