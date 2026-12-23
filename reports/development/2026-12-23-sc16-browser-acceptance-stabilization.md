# Development report: SC-16 browser acceptance stabilization

- Date: 2026-12-23
- Branch: `feature/sc-16-browser-acceptance-stabilization`
- Base: `feature/premium-editor-buyer-ui` (which is 8 commits ahead of the SC-13 branch)
- Pull request: pending CI validation
- Scope: restore Structure-panel context after deleting a selected object and add an E2E regression check.

## Confirmed failure

GitHub Actions run [51089097704](https://github.com/dreammy1/seatcanvas-wordpress-plugin/actions/runs/51089097704) completed the WordPress Playground + Chromium setup and JavaScript regression suite, but the editor browser test timed out at `tests/e2e/editor.spec.mjs:376`.

The Playwright trace and screenshot show that:
- The test successfully duplicated the selected linked row and deleted the duplicate.
- The next click timed out because the original row's tree item was not visible.
- `deleteSelection()` unconditionally cleared `S.structureFocusId`, `S.selected` and `S.selectedIds`.
- The Structure tree rebuilt without a selected row or parent context; section children returned to their collapsed state.

## Changes in SC-16

- Deleting a row/table or other child object now retains the nearest useful context:
  - Prefer the remaining sibling object in the same section.
  - Otherwise retain the parent section.
  - For standalone objects/seats, retain the owning row/table/section/floor context when available.
- The retained item becomes the selection/focus target after the deleted item is removed.
- The E2E test now asserts that the remaining original row is visible and selected after deleting its duplicate, before continuing to delete it and exercise section fill.
- No chart schema, buyer API, published chart state, booking, inventory or payment behavior is changed.

## Validation status

- Previous SC-13 code checks and ZIP packaging passed on `7c2edfd926f8487e39e9184d28d0b0ab9c193c51`.
- Previous SC-13 browser acceptance failed as described above.
- SC-16 must pass the new GitHub Actions unit, WordPress Playground + Chromium and package workflows before this branch is considered validated.
- Hosted WordPress staging, touch hardware, Safari/Firefox and screen-reader acceptance remain outstanding.

## Safeguards

- Based on the user's newest `feature/premium-editor-buyer-ui` branch, preserving SC-14 and SC-15 work.
- No direct commits to `main`.
- No PR merge or live WordPress deployment.
- SeatCanvas remains standalone; LatePoint, booking, inventory, checkout and payment integration stay deferred.


## CI workflow correction discovered during SC-16

The first SC-16 run exposed a second, independent repository issue: PHP lint passed, but `.github/workflows/php-lint.yml` still referenced the old buyer `.mjs` paths after SC-15 renamed those modules to `.js`. The syntax step therefore failed before reaching the unit tests. SC-16 updates those paths and adds a branch-specific installable ZIP workflow that checks the versioned 0.1.7 module paths and rejects legacy buyer `.mjs` files. These checks must pass on the resulting branch commit.
