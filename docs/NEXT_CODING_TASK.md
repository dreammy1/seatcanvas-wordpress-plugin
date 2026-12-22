# Next coding task: SC-13 complete standalone editor gesture QA

**Current automated status:** SC-09 code checks and package validation passed. SC-10 Structure panel code checks and package validation passed. SC-11 disposable WordPress Playground + Chromium acceptance passed (run 51075187514). SC-12 Structure tree keyboard navigation passed the unit/code checks and the live WordPress Playground + Chromium browser test (code run 51076948891; browser run 51076948835). PRs #12–#14 remain draft and unmerged pending hosted-staging acceptance.

## SC-13 scope

Finish the remaining standalone editor interaction acceptance paths before adding new booking or inventory features.

- Resize a selected section/shape/row using corner and edge handles with real pointer input.
- Verify child seats remain aligned when a row/table parent is resized.
- Verify desktop palette drag/drop for section, row, table, booth and aisle tools.
- Verify drag lifecycle recovery for pointercancel, lostpointercapture and window blur.
- Verify gesture undo/redo restores the exact canonical geometry and linked-seat positions.
- Verify the same core interactions at multiple zoom levels and after opening/closing the Structure panel.
- Retain mobile select-tool-then-canvas interaction; validate with real touch hardware separately.

## Automated validation

1. Add each browser acceptance to the disposable WordPress Playground + Chromium suite.
2. Keep Node unit tests for pure geometry/pointer helpers and the canonical Structure tree.
3. Run PHP lint, JavaScript syntax, all Node tests and Composer validation.
4. Rebuild and verify the installable WordPress ZIP after source changes.

## Required hosted-staging gate

- Install the current SC-13 build on a disposable real WordPress staging site.
- Repeat draw, palette drop, select, move, resize, row/table seat alignment, undo/redo and pointer cancellation.
- Verify SC-10 add/rename/duplicate/delete and floor/zone switching in Structure.
- Verify SC-12 ArrowUp/Down, ArrowLeft/Right, Home/End, Enter/Space, focus visibility and Escape.
- Test physical mobile/tablet touch and at least one screen-reader workflow separately from Chromium viewport emulation.
- Record exact WordPress/PHP/browser versions and test viewport/device details.

## Safeguards

- Keep the plugin fully standalone until editor/admin and buyer preview are QA-approved.
- No LatePoint, booking, inventory hold, ticket purchase or payment integration in this phase.
- No production WordPress edits or live deployment without explicit approval.
- Keep PRs #12–#15 draft/unmerged until the real hosted-staging acceptance matrix is complete.
- Do not push directly to main or merge PRs without fresh explicit project-manager approval.
