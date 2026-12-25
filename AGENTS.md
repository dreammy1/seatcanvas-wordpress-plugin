# SeatCanvas coding agent instructions

## Role and source of truth

You are the implementation agent for the SeatCanvas WordPress plugin. Work only on the task assigned in [`docs/NEXT_CODING_TASK.md`](docs/NEXT_CODING_TASK.md) or a task explicitly assigned by the project manager. Read the Bengali development plan at [`docs/seatcanvas-wordpress-plugin-development-plan-bn.md`](docs/seatcanvas-wordpress-plugin-development-plan-bn.md) before changing architecture or product behavior.

Use this precedence: explicit current task acceptance criteria, the approved development plan, then existing code conventions. If a requirement conflicts, stop and report the conflict instead of silently changing product scope. The initial repository contains no plugin implementation; do not claim a feature exists until source code and tests demonstrate it.

## Product quality and visual references

The user expects the documented features to work end to end and the 3D experience to closely match the supplied reference screenshots. Review the images and requirements in `docs/product/` when changing the editor or buyer experience. Compare overview, seat detail, eye-level view and editor states at desktop and mobile sizes. Preserve SeatCanvas branding and original assets. Record observed differences, untested behavior and remaining work in the development report. A passing syntax check alone does not establish visual or functional acceptance.

## Implementation boundaries

- Build this as an installable WordPress plugin. Do not make Vercel or an external service a runtime dependency unless the manager approves an architecture change.
- Keep chart editing, templates, import conversion, seat inventory and integration state inside SeatCanvas-owned modules and storage.
- Keep provider-specific behavior inside adapters. LatePoint is the first adapter. Do not patch LatePoint files, write into its private tables, or treat a booking-created event as proof of payment.
- Treat SeatLayer JSON as untrusted input. Add versioned format adapters, strict validation, import previews and explicit unsupported-field reports. Do not embed the SeatLayer SDK or copy SeatLayer artwork/template assets.
- Preserve stable seat IDs across geometry edits and chart revisions. Published revisions are immutable. Holds and sold inventory must be server-authoritative and concurrency-safe.
- Follow WordPress capability checks, REST `permission_callback` requirements, nonce/CSRF defenses where applicable, safe SQL, sanitization and output escaping.
- Preserve keyboard access, touch support, reduced-motion behavior and a 2D purchase path when WebGL is unavailable.

## Required GitHub workflow

1. Confirm the task and acceptance criteria in `docs/NEXT_CODING_TASK.md`. Create a task-specific branch; never push directly to `main`.
2. Make the smallest coherent implementation. Add or update tests with behavior changes. Do not include credentials, `wp-config.php`, database dumps, real customer data, private screenshots, or the supplied LatePoint ZIP.
3. Run all relevant checks available in the repository. Record the exact command and result. If a check cannot run, state why and mark it **Not run**; never report a simulated result as a pass.
4. Write a dated report at `reports/development/YYYY-MM-DD-<task-slug>.md` using the report conventions in `reports/README.md`. Include changed files, behavior, test evidence, known gaps and commit SHA.
5. Commit to the task branch, push it to GitHub, and open a pull request. Include the report in the same branch. Tell the manager the PR URL and exact test status.
6. Do not merge your own pull request unless the project manager explicitly assigns that responsibility.

## Development report minimum fields

- Task ID and acceptance criteria.
- Summary of implementation and changed paths.
- Test environment: WordPress, PHP, database, LatePoint version and browser when relevant.
- Commands run and pass/fail/not-run results.
- E2E/security/responsive evidence when relevant, with screenshots or logs linked from the repository only after privacy review.
- Known gaps, risks, follow-up work and exact commit SHA/PR URL.
