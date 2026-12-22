# Next coding task: SC-12 keyboard navigation for the canonical Structure tree

**Current automated status:** SC-09 interaction code checks and package validation passed. SC-10 Structure code checks and package validation passed. SC-11 disposable WordPress Playground + Chromium browser acceptance passed (run 51075187514). PRs #12, #13 and #14 remain draft and unmerged pending hosted-staging acceptance.

## SC-12 scope

Implement full keyboard navigation for the existing canonical Structure panel without changing its source-of-truth hierarchy or canvas-selection behavior.

- Use roving tabindex: one visible tree item in the tab order; arrow navigation moves focus among visible items.
- ArrowDown / ArrowUp move to the next / previous visible tree item.
- Home / End move to the first / last visible tree item.
- ArrowRight expands a collapsed item that has children; when already expanded, it moves to the first visible child.
- ArrowLeft collapses an expanded item; when already collapsed, it moves focus to its parent.
- Enter / Space activates the focused item using the same selection and floor-switch path as pointer activation.
- Keep selection highlighting and focus state distinct but synchronized where appropriate.
- Ensure collapse/expand updates aria-expanded and hidden group state, and hidden descendants are skipped during navigation.
- Opening the Structure panel should focus the selected item or first visible tree item; Escape should still close the panel and restore focus to the Structure toolbar button.
- Preserve pointer/touch behavior and responsive layout.

## Automated validation

1. Add JavaScript unit tests for visible-tree traversal, parent/child navigation, collapse rules and roving tabindex decisions where logic can be isolated.
2. Extend the WordPress Playground + Chromium browser suite to exercise ArrowUp/Down, ArrowLeft/Right, Home/End and Enter/Space; verify focus and selected item state.
3. Run PHP lint, JavaScript syntax, existing Node tests, Composer validation and the installable ZIP workflow.
4. Do not mark the feature complete unless the keyboard browser test passes.

## Required manual acceptance

- Install the current plugin on a disposable real WordPress staging site.
- Verify the SC-09 gesture matrix: draw, move, resize, pointer cancel, undo/redo and desktop palette drop.
- Verify SC-10 add/rename/duplicate/delete, floor/zone switching, row/table linked seats and tree selection.
- Test keyboard-only navigation, browser focus visibility, screen reader behavior, tablet/mobile and touch hardware separately.
- Record exact WordPress/browser versions and viewport/device evidence in the QA report.

## Safeguards

- Finish the standalone editor before adding LatePoint or any other booking integration.
- No production WordPress edits or live deployment without explicit approval.
- Keep PR #12, #13 and #14 draft/unmerged until the real staging acceptance matrix is complete.
- Do not push directly to main or merge PRs without fresh explicit project-manager approval.
