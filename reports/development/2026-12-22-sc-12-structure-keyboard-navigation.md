# Development report: SC-12 Structure tree keyboard navigation

- Date: 2026-12-22
- Branch: feature/sc-12-structure-keyboard-navigation
- Base: feature/sc-11-playwright-editor-e2e
- Pull request: pending
- Task: Complete keyboard navigation for the canonical Structure tree without changing the source-of-truth hierarchy or pointer/touch selection behavior.

## Delivered

- Added pure keyboard navigation helpers to assets/editor/seatcanvas-structure.js:
  - Stable canonical tree keys for selectable and non-selectable nodes.
  - Visible-node traversal that skips collapsed descendants.
  - Deterministic actions for ArrowUp/Down, ArrowLeft/Right, Home/End, Enter and Space.
- Updated the editor Structure renderer:
  - Roving tabindex keeps one visible tree item in the normal tab order.
  - All hierarchy nodes, including chart root and non-selectable group headings, are keyboard reachable.
  - ArrowDown/ArrowUp move through visible nodes.
  - Home/End move to first/last visible tree items.
  - ArrowRight expands a collapsed node; another ArrowRight moves to its first child.
  - ArrowLeft collapses an expanded node or moves focus to the nearest parent.
  - Enter/Space activate selectable nodes through the same canonical selection/floor-switch routine as pointer clicks; non-selectable group headings toggle expansion.
  - aria-expanded, aria-selected, roving tabindex and focus state are synchronized with the DOM.
  - Opening Structure focuses the selected item or first visible item. Escape still closes Structure and restores focus to the toolbar toggle.
  - Disclosure buttons remain mouse/touch usable but are removed from the independent tab order so the tree has a single keyboard navigation model.
- Styled non-selectable chart/group rows distinctly from selectable canonical items.
- Added five pure Node tests for visible traversal, previous/next/Home/End, right expand/child, left collapse/parent, and Enter/Space activation.
- Extended the WordPress Playground + Chromium test to drive the live Structure tree with keyboard events.

## Automated validation

| Check | Result | Evidence |
|---|---|---|
| PHP lint, JavaScript syntax, polygon helper tests, Composer validation | Pass | GitHub Actions run 51076948891 |
| Full existing Node regression suite, including Structure navigation tests | Pass | Browser workflow run 51076948835 |
| Disposable WordPress Playground + Chromium editor interaction and keyboard acceptance | Pass | Browser workflow run 51076948835 |
| Hosted WordPress staging acceptance | Not run | Requires a separate real staging install |
| Real keyboard-only assistive-technology/screen-reader walkthrough | Not run | Not replaced by automated browser assertions |
| Physical tablet/mobile touch test | Not run | 900px/390px browser emulation only |
| Production deployment | Not performed | No site was modified |

## Remaining manual acceptance

- Install the SC-12 ZIP on a disposable real WordPress staging site and verify keyboard focus visibility at typical desktop and laptop zoom.
- Repeat keyboard navigation with a screen reader and verify floor/zone/object announcement and expansion state.
- Verify touch and pointer disclosure controls remain comfortable on real devices.
- Run the SC-09 gesture matrix: palette drop, draw, select, move, resize, undo/redo, pointer-cancel and lost-capture.
- Keep PRs #12–#15 draft/unmerged until the hosted staging matrix is complete.

## Safeguards

- The plugin remains fully standalone; no LatePoint or booking integration was added.
- No production WordPress site was edited or deployed.
- No PR was merged and main was not modified.

## Next suggested task

- SC-13: expand browser acceptance for resize handles, desktop palette drag/drop, pointer cancellation/lost capture and gesture undo/redo, then use the same matrix on hosted staging before closing the standalone editor QA gate.
