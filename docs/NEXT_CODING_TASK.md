# Next coding task: SC-11 editor validation and interaction QA

**Current implementation:** SC-10 canonical Structure panel is in review. SC-09 remains the prerequisite interaction repair branch. Both PRs remain draft and unmerged pending acceptance.

## SC-11 automated browser coverage

A disposable WordPress Playground + Chromium test suite is being added to the repository. It must verify:

- The plugin activates in a fresh WordPress instance without LatePoint.
- The editor loads and can create a chart through its authenticated REST route.
- A real canvas pointer drag moves a section and autosaves the canonical geometry.
- A real canvas drag creates a row and linked seats.
- The Structure tree reflects floors, zones, sections, rows and seat children from the saved chart document.
- Canvas seat selection is highlighted in the tree; tree row selection updates the editor selection.
- Linked seats appear only once beneath their owning row.
- Structure panel remains available at desktop, tablet and phone viewport widths and Escape closes it.

## Required validation gates

1. GitHub Actions must pass the existing PHP/JavaScript/Node/Composer checks.
2. The WordPress Playground + Chromium browser suite must pass on the SC-11 branch.
3. The installable SC-10 plugin must still be installed and tested on a disposable real WordPress staging site. Verify draw, drop, select, move, resize, undo/redo, touch and Structure add/rename/duplicate/delete/floor-zone updates.
4. Record the browser, viewport and WordPress runtime evidence in a QA report. Mobile/tablet, keyboard and screen-reader checks must be stated separately.
5. Keep PR #12 and PR #13 draft/unmerged until the real staging acceptance checklist is complete. A passing Playground test does not replace hosted-staging or device testing.

## Safeguards

- No production WordPress edits or live deployment.
- No booking/payment integration or LatePoint dependency.
- Do not push directly to main or merge any PR without explicit project-manager approval.
