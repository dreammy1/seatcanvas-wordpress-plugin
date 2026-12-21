# Development report: SC-02 canonical chart schema and validation

- Date: 2026-12-21
- Branch: \`feature/sc-02-chart-schema\`
- Commit: 96d0968ad77e67dfcdafcb6e225c5ce7524a955b (report included in this branch head; subsequent report-status commit follows)
- Pull request: pending
- Environment: GitHub-hosted source authoring; no WordPress database or browser staging environment attached. PHP/WordPress integration tests have not yet been executed.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Define a versioned canonical document and stable seat-ID rules | Pass | \`docs/architecture/canonical-chart-schema-v1.md\` |
| Add machine-readable JSON Schema | Pass | \`schemas/seatcanvas-chart-v1.schema.json\` |
| Validate chart writes server-side | Pass (implementation) | \`includes/class-seatcanvas-chart-validator.php\`; repository create/save now delegate to \`Chart_Validator::validate()\`. Runtime tests pending. |
| Enforce IDs, supported types, geometry and relationships | Pass (implementation) | Validator checks UUID uniqueness, object types, finite geometry, dimensions, parent references, row references and seat references. Runtime tests pending. |
| Preserve supplied IDs exactly | Pass (implementation) | Validator normalizes no element IDs; test added for preserved seat ID. Runtime tests pending. |
| Add success and rejection fixtures | Pass (tests authored) | \`tests/test-seatcanvas-foundation.php\` adds stable ID, duplicate ID, negative geometry and dangling-reference tests. PHPUnit not yet run. |
| Keep booking integrations out of scope | Pass | No LatePoint or other booking adapter code added. |

## Changes

- Added canonical chart document contract and stable ID/revision/migration rules.
- Added JSON Schema v1.
- Added a reusable PHP chart validator and loaded it before the chart repository.
- Routed chart creation and draft updates through the validator.
- Added validation tests.
- Updated the README, task board and next-task instructions to reflect the user-approved standalone-first sequence. The earlier Phase 0 LatePoint spike is deferred to the final integration phase.

## Checks run

| Command or test | Result | Notes |
|---|---|---|
| GitHub Actions PHP syntax lint | Pass | Run 50841411941 passed on commit 96d0968ad77e67dfcdafcb6e225c5ce7524a955b: https://github.com/dreammy1/seatcanvas-wordpress-plugin/actions/runs/50841411941. |
| Composer validation | Pass | Included in run 50841411941; `composer validate --no-check-publish` passed. |
| PHPUnit | Not run | No configured WordPress PHPUnit test database/environment is connected. |
| WordPress activation, REST and browser tests | Not run | No staging site was modified. |
| JSON Schema validator | Not run | No schema-validation CLI/dependency is configured in the repository. |

## Known gaps and risks

- The schema and PHP validator need independent review for complete parity, especially JSON Schema format handling and object-specific constraints.
- SeatLayer import compatibility remains unverified until a real published-chart export fixture is supplied.
- Stable ID rules are defined and validated, but editor operations that preserve IDs are not yet implemented.
- Chart ownership enforcement and concurrency-safe revision numbering belong to SC-03.
- The connected WordPress site was not used: this task only changes source code and tests, and a production site is not an appropriate substitute for a disposable staging test environment.

## Next suggested task

- SC-03: complete standalone chart/floor/zone/section CRUD, ownership/capability rules, REST contract and safe revision concurrency.
