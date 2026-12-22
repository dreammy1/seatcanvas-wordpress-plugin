# Development report: SC-11 WordPress editor browser acceptance

- Date: 2026-12-22
- Branch: feature/sc-11-playwright-editor-e2e
- Base: feature/sc-10-canonical-structure-panel
- Pull request: pending
- Task: Add disposable WordPress + Chromium browser coverage for SC-09 canvas interactions and SC-10 Structure.
- Environment: Node.js 22 in GitHub Actions; WordPress Playground with PHP 8.3 and latest WordPress; Chromium via Playwright. No hosted WordPress staging or production site is used.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Fresh WordPress instance activates SeatCanvas without LatePoint | Implemented; CI pending | Playground Blueprint activates the SeatCanvas plugin |
| Editor opens with authenticated admin session | Implemented; CI pending | tests/e2e/editor.spec.mjs |
| Canvas click selects a canonical section | Implemented; CI pending | Chromium canvas pointer click |
| Canvas drag moves a section and autosaves geometry | Implemented; CI pending | REST draft polling assertion |
| Canvas drag creates a row with linked seats | Implemented; CI pending | Chromium pointer drag and saved document assertion |
| Canonical Structure reflects row and nested seats exactly once | Implemented; CI pending | Tree DOM assertions against saved seat IDs |
| Tree seat selection and row selection synchronize with editor | Implemented; CI pending | aria-selected and inspector assertions |
| Responsive panel and Escape-to-close | Implemented; CI pending | 900px/390px viewports and Escape assertion |
| Hosted staging, Safari/Firefox, touch and screen-reader acceptance | Not run | Requires separate hands-on staging/device session |

## Changes

- Added exact-version dev dependencies for Playwright Test and WordPress Playground CLI in package.json.
- Added Playwright configuration with one worker and failure diagnostics.
- Added a real browser test that launches a disposable WordPress Playground server, mounts and activates SeatCanvas without any booking plugin, seeds a canonical chart through the authenticated REST API, then exercises the editor canvas and Structure panel with Chromium pointer/keyboard events.
- Added a GitHub Actions workflow for feature branches and pull requests; it installs Chromium, runs the existing Node regression suite, executes the browser test, and uploads failure diagnostics.
- Updated docs/NEXT_CODING_TASK.md with the full acceptance checklist and explicit manual staging gate.

## Checks run

| Command or test | Result | Notes |
|---|---|---|
| node --test tests/js/*.test.js | Not run locally | Dependencies/runtime are installed by CI; no local package installation attempted in this session. |
| npm run test:e2e | Pending CI | Requires WordPress Playground CLI and Chromium downloaded by the workflow. |
| PHP lint / JavaScript syntax / Composer | Not run on this branch yet | Existing code-check workflow should run on push. |
| GitHub Actions browser workflow | Pending | Record run URL and result after push. |
| Hosted WordPress browser/staging | Not run | No staging site is configured. |
| Production site deployment | Not performed | No site was modified. |

## Known gaps and risks

- WordPress Playground uses a disposable WordPress runtime and does not establish compatibility with the user's hosting stack, database configuration, browser extensions or caching/security plugins.
- The first CI run may expose environment-specific issues in plugin activation, REST authentication, canvas sizing or pointer behavior; fix reproduced failures and rerun before treating the browser suite as accepted.
- Safari, Firefox, real touch hardware, screen-reader use and the hosted staging checklist remain separate gates.
- PR #12 (SC-09) and PR #13 (SC-10) remain draft and unmerged pending hosted staging acceptance.

## Next suggested task

- Run and stabilize this browser suite, then perform the real staging acceptance matrix. Do not start booking or payment integration before the standalone editor passes QA.
