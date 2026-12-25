# Development report: reservation contract, venue conversion and LatePoint setup

- Date: 2026-12-24
- Branch: `feature/reservation-contract-import`
- Base: `6d344c8821022c4cb9a9729964b320621c9ad378` (draft PR #25)
- Plugin version: 0.1.19
- Environment: Windows, PHP 8.3 CLI, Node 22; no configured WordPress PHPUnit database or LatePoint core.

## Acceptance

| Criterion | Status | Evidence |
|---|---|---|
| Separate price source from chart defaults | Implemented | Public projection strips chart prices; binding prices use integer minor units. |
| Transactional holds and occurrence checks | Implemented, database tests not run | Binding row lock, all-or-none unit inserts, idempotent requests, expiry, validation and transitions. |
| LatePoint settings and link setup | Implemented, UI not run | Settings switch controls admin menu and form links; links are stored as inactive drafts. |
| Mandatory LatePoint booking step and lifecycle | Blocked | Authorized 5.7.11 core and Events runtime needed to verify correlation and payment transitions. |
| Venue conversion | Pass in CLI | Six supplied exports converted with seat counts and unique IDs preserved. |
| WordPress import and ledger integration | Not run | WP_TESTS_DIR is not configured. PHPUnit cases were added. |

## Scale evidence

The PHP CLI shim converted Hockey Arena (11,948 seats), Uber Arena
(13,784), Theatre fan (1,001), Arena end stage (8,430), Football stadium
(8,136) and Gala dinner (360 table seats). In the recorded run conversion
took approximately 6–207 ms per file and peak process memory reached 38 MiB.
Timing depends on the machine and concurrent work. The benchmark checks
seat counts, unique object IDs and positive canvas bounds. It does not measure
WordPress persistence, editor rendering or browser performance.

Curved rows use an explicitly approved approximation. One embedded image
was omitted with explicit approval. Preview lists omitted fields, including
source prices, theme and unsupported geometry settings. Imports create new
drafts; they do not update an existing chart.

## Checks

| Command | Result |
|---|---|
| `php tests/benchmark-venue-import.php <six local exports>` | Pass |
| `npm.cmd run test:unit` | Pass, 87 tests |
| `php -l` on PHP source and tests | Pass |
| `node --check` on changed JavaScript | Pass |
| `git diff --check` | Pass |
| WordPress PHPUnit and concurrent database tests | Not run, test environment unavailable |
| LatePoint service/event, payment and cancellation flows | Not run, core runtime unavailable |

## Remaining work

Implement and verify the LatePoint step and durable order/booking correlation
before enabling any link for booking. Verify price adjustment semantics,
concurrent requests, expiry and rescheduling. Test the import UI and large
charts in WordPress. Review [the PR sequence](../../docs/github-review-sequence.md)
before merging the consolidated branch.
