# Development report: SC-10 canonical Structure panel

- Date: 2026-12-22
- Branch: feature/sc-10-canonical-structure-panel
- Base: feature/sc-09-editor-interaction-engine
- Pull request: #13, draft/open/unmerged (stacked on PR #12)
- Task: Add a Structure button that opens a canonical canvas hierarchy panel and highlights the selected item.
- Scope: Standalone WordPress editor only. No production-site changes; no booking platform integration.

## Delivered

- Added a toolbar Structure button with expanded state and a dedicated close action.
- Added a docked Structure panel between the tool rail and canvas on desktop; it moves above the canvas on smaller screens.
- Added a pure canonical-tree builder over the chart document's floors, zones, sections and objects arrays.
- Nested linked row/table seats under their owner and avoids displaying the same seat twice.
- Retains unzoned sections, orphaned zones/sections and objects with missing/unknown floor references in an Unassigned floor group.
- Refreshes the tree after document changes; selection-only updates avoid rebuilding the full tree on every pointer-move frame.
- Clicking a floor/zone switches canvas floor; clicking a section or object changes to Select mode and selects it in the canvas.
- Canvas selection updates tree highlight; selected paths expand to keep the selected item visible.
- Added disclosure toggles, tree roles, aria-selected state, UUID tooltips, keyboard focus styling, Escape-to-close and responsive layout.
- Added five Node tests for hierarchy, seat ownership, dynamic add/rename/delete, orphan references and unzoned sections.
- Added helper enqueue, CI JavaScript syntax validation and plugin version 0.1.2.

## Validation

- PHP lint, JavaScript syntax, Node tests and Composer validation: pass on the SC-10 source branch.
- Installable SC-10 ZIP assembly and integrity: pass.
- WordPress Playground + Chromium browser acceptance: pass on the stacked SC-11 branch (run 51075187514). Verified floor/zone/section hierarchy, linked row seats exactly once, canvas seat highlight, tree row selection, responsive panel at 900px/390px and Escape-to-close.
- Hosted WordPress browser/staging acceptance: not run.
- Real mobile/tablet hardware, screen-reader and cross-browser walkthrough: not run.

## Staging acceptance checklist

1. Open Structure and verify every floor, zone, section and existing canvas object appears.
2. Add a section, row, table, seat, aisle and label; verify each appears after the editor updates.
3. Rename and duplicate an item; verify the displayed label and entry count update.
4. Delete an item; verify its node disappears and linked row/table seats are not shown twice.
5. Select on canvas and verify the correct tree node is highlighted; select a tree node and verify canvas selection and floor switch.
6. Collapse/expand sections and rows, then select a nested seat on canvas; the panel should reveal the selected path.
7. Test desktop, tablet and mobile widths and press Escape to close.

## Risks / boundaries

- The hierarchy is a view of canonical draft document records. It does not create a second source of truth or add database persistence.
- This is a navigable hierarchy, not yet a full layer manager with drag reordering, hide/lock, multi-select tree gestures or object visibility toggles.
- Full tree-specific keyboard navigation has not yet been implemented; SC-12 is assigned to Arrow-key navigation, Home/End, activation and roving focus.
- Browser viewport emulation is not real-device acceptance.
- No live WordPress site was modified.
