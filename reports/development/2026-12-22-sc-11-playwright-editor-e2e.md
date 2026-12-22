# Development report: SC-11 WordPress editor browser acceptance

- Date: 2026-12-22
- Branch: feature/sc-11-playwright-editor-e2e
- Base: feature/sc-10-canonical-structure-panel
- Pull request: [#14](https://github.com/dreammy1/seatcanvas-wordpress-plugin/pull/14), draft/open/unmerged
- Latest test commit: `6c7876346af6364845714031e256ac404a232935`
- Task: Add disposable WordPress + Chromium browser coverage for SC-09 canvas interactions and SC-10 Structure.
- Environment: Node.js 22 in GitHub Actions; WordPress Playground with PHP 8.3 and latest WordPress; Chromium via Playwright. No hosted WordPress staging or production site is used.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Fresh WordPress instance activates SeatCanvas without LatePoint | Passed in setup | Playground Blueprint activates SeatCanvas |
| Editor opens with authenticated admin session | Passed in setup | tests/e2e/editor.spec.mjs |
| Chart can be seeded and loaded through authenticated REST API | Passed in prior run | Chart was loaded and Draft loaded status verified |
| Canvas pointer click selects a section | Pending rerun | Earlier run showed stale canvas transform after layout |
| Canvas drag moves a section and autosaves geometry | Pending | REST draft polling assertion |
| Canvas drag creates a row with linked seats | Pending | Chromium pointer drag and saved-document assertion |
| Canonical Structure reflects row and nested seats exactly once | Pending | Tree assertions compare to saved seat_ids |
| Canvas seat and tree row selection synchronize | Pending | aria-selected and inspector assertions |
| Responsive panel and Escape-to-close | Pending | 900px/390px viewports and Escape assertion |
| Hosted staging, Safari/Firefox, touch and screen-reader acceptance | Not run | Separate hands-on staging/device session required |

## Changes

- Added exact-version dev dependencies for Playwright Test and WordPress Playground CLI in package.json.
- Added Playwright configuration with one worker and failure diagnostics.
- Added a disposable WordPress Playground test that mounts and activates SeatCanvas without a booking plugin, seeds a canonical chart through authenticated REST, and exercises the editor with real Chromium pointer/keyboard events.
- The browser suite covers section selection/movement, row drawing and linked-seat persistence, canonical Structure nesting without duplicate seat entries, canvas/tree selection synchronization, responsive panel visibility and Escape-to-close.
- Added a GitHub Actions workflow for feature branches and pull requests. It runs the existing Node regression suite, executes the browser test and uploads diagnostics on failure.
- The first browser attempts identified and fixed two distinct issues: an editor boot exception caused by attaching the Quick Search listener before its input existed, and stale chart transforms after the responsive canvas viewport changed size.
- Moved the Quick Search listener into the lazy dialog-creation routine on the stacked SC-09/SC-10/SC-11 branches.
- Added a ResizeObserver-backed canvas resize/refit on the stacked branches, and made the browser test wait for layout frames before calculating pointer positions.

## Checks run

| Command or test | Result | Notes |
|---|---|---|
| Existing JavaScript regression suite | Pass | Latest run 51073584569 completed this step successfully |
| PHP lint / JavaScript syntax / Composer | Pass | Latest code checks run 51073584447 |
| WordPress Playground + Chromium browser suite | In progress | Latest run 51073584569; interaction step is not yet complete |
| Hosted WordPress browser/staging | Not run | Requires separate real staging session |
| Production site deployment | Not performed | No site was modified |

## Known gaps and risks

- The first E2E attempt caught a genuine Quick Search initialization crash; fixed in SC-09, SC-10 and SC-11.
- The second and third attempts reached the chart but failed canvas selection because the chart transform could become stale after layout size changes; ResizeObserver now refits the canvas on viewport changes. The current E2E run must confirm the correction.
- WordPress Playground does not establish compatibility with the user's hosting stack, database configuration, browser extensions or caching/security plugins.
- Safari, Firefox, real touch hardware, screen-reader use and hosted staging remain separate validation gates.
- PR #12 (SC-09), PR #13 (SC-10) and PR #14 (SC-11) remain draft and unmerged pending acceptance.

## Next suggested task

- Stabilize the current Playwright run, then expand browser coverage to resize/undo/redo and palette drag/drop. Complete the separate hosted staging acceptance matrix before booking or payment work begins.
