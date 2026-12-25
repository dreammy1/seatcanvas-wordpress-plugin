# Development report: SC-16 browser acceptance stabilization

- Date: 2026-12-23
- Branch: `feature/sc-16-browser-acceptance-stabilization`
- Base: `feature/premium-editor-buyer-ui`, stacked on the SC-13 work
- Pull request: https://github.com/dreammy1/seatcanvas-wordpress-plugin/pull/17 (draft)
- Validated source commit: `912a7162ff619bb770a9244de48bf678ea20fbbc`

## Confirmed regression and root cause

The SC-13 browser run [51089097704](https://github.com/dreammy1/seatcanvas-wordpress-plugin/actions/runs/51089097704) timed out after deleting a duplicated row because the original row's Structure tree item was hidden.

The Playwright trace showed that `deleteSelection()` unconditionally cleared `S.structureFocusId`, `S.selected` and `S.selectedIds`. The Structure tree then rebuilt without a selected row or parent context, so the section's children were collapsed.

## Changes in SC-16

- Deleting a row/table or other child object retains the nearest useful context:
  - Prefer the remaining sibling object in the same section.
  - Otherwise retain the parent section.
  - For standalone objects/seats, retain the owning row/table/section/floor context when available.
- The remaining item becomes the selection/focus target after deletion.
- E2E coverage asserts that the remaining original row stays visible and selected after deleting its duplicate.
- The browser test now exercises the current premium **Fill / plan seats** dialog, including preview readiness, submit, modal close and generated rows.
- The preview test now matches the current status label, **2D buyer map**, rather than the older SC-13 label.
- The CI syntax workflow now checks the buyer `.js` paths introduced by SC-15 instead of obsolete `.mjs` paths.
- Added a branch-specific SC-16 ZIP workflow that checks the version 0.1.7 plugin files, JavaScript/PHP syntax, the `seatcanvas/` plugin root and archive integrity.

No chart schema, buyer API, published chart state, booking, inventory or payment behavior was changed.

## Validation on commit `912a7162ff619bb770a9244de48bf678ea20fbbc`

| Check | Result | Evidence |
|---|---|---|
| PHP lint and JavaScript syntax / code checks | Passed | [Run 51323828117](https://github.com/dreammy1/seatcanvas-wordpress-plugin/actions/runs/51323828117) |
| JavaScript regression suite | Passed (77/77) | Browser workflow test step |
| WordPress Playground + Chromium editor acceptance | Passed | [Run 51323828149](https://github.com/dreammy1/seatcanvas-wordpress-plugin/actions/runs/51323828149) |
| Installable SC-16 ZIP packaging | Passed | [Run 51323828110](https://github.com/dreammy1/seatcanvas-wordpress-plugin/actions/runs/51323828110) |

The install candidate is plugin version 0.1.7, includes the current buyer `.js` modules, has no legacy buyer `.mjs` modules, and has a verified `seatcanvas/` root. SHA-256:
`ef44c4b0e4e1e0bce9c1ed56969615f5016726be11ba9faa07180cad10092105`

## Remaining acceptance gates

- Hosted WordPress staging has not been tested.
- Physical touch devices, Safari/Firefox and screen-reader acceptance remain outstanding.
- Passing Playground + Chromium does not replace those checks.

## Safeguards

- Based on the premium editor/buyer branch and preserves SC-14 and SC-15 work.
- No direct commits to `main`.
- No PR merge or live WordPress deployment.
- SeatCanvas remains standalone; LatePoint, booking, inventory, checkout and payment integration stay deferred.
