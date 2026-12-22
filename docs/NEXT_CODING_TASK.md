# Next coding task: SC-14 hosted-staging acceptance and interaction hardening

**Current scope:** SC-13 adds a polish pass to the standalone live canvas: smoother pointer movement, expanded transform handles, larger tool defaults, collision-aware placement, working duplicate/delete actions, and a private draft buyer preview with 2D/3D modes. Automated checks and staging acceptance remain separate gates.

## SC-14 priorities

1. Install the latest SC-13 build on disposable hosted WordPress staging and run the full editor interaction matrix against real WordPress, not only Playground.
2. Verify resize behavior for rotated rectangles, custom polygons, rows and tables; verify linked-seat positions and footprints remain aligned.
3. Verify drawing and palette drag/drop for section, row, table, booth, stage, aisle, entrance, General Admission, wayfinding and label tools.
4. Test pointercancel, lostpointercapture, window blur, browser tab switching and undo/redo against canonical saved geometry.
5. Verify duplicate/delete for sections and linked rows/tables, including categories, seat attributes and 3D section metadata.
6. Compare the admin's draft preview against the buyer-facing renderer in 2D and 3D; verify WebGL fallback, responsive modal sizing, floor switching and focus restoration.
7. Test physical touch devices, Safari/Firefox and at least one screen-reader workflow separately from Chromium viewport emulation.
8. Record WordPress/PHP/browser versions, devices, viewport sizes, screenshots and actual staging results.

## Automated validation maintained

- PHP lint, JavaScript syntax, Node regression suite and Composer validation.
- Disposable WordPress Playground + Chromium editor acceptance.
- SC-13 package workflow verifies the full plugin root and installable ZIP integrity.

## Release safeguards

- Keep SeatCanvas standalone; do not add LatePoint, booking, inventory holds, ticket purchase or payments until the editor/admin and buyer preview are QA-approved.
- No production WordPress edits or live deployment without explicit approval.
- Keep PRs #12–#16 draft/unmerged until hosted staging and device acceptance are reviewed.
- Do not push directly to main or merge PRs without fresh explicit project-manager approval.
