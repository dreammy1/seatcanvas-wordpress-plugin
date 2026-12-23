# Next coding task: SC-17 hosted-staging and cross-device acceptance

**Current branch:** `feature/sc-17-cross-browser-acceptance`, stacked on `feature/sc-16-browser-acceptance-stabilization` and the draft SC-16 PR #17.

**SC-16 automated status:** Passed on the SC-16 stabilization branch. The SC-17 branch extends the disposable WordPress browser acceptance workflow to a Chromium, Firefox and WebKit matrix. This adds automated browser-engine coverage; it does not claim hosted staging or physical-device acceptance.

## SC-17 priorities

1. Run the GitHub Actions browser matrix and fix any genuine Firefox/WebKit compatibility defects.
2. Install the validated package on a disposable hosted WordPress staging site; do not use production.
3. Exercise the complete editor workflow: create chart from blank/template/import, configure categories, add floors/zones/sections, draw/drop, move, resize, rotate, duplicate/delete, undo/redo and autosave.
4. Verify bulk seat planning for target capacity, exact row count, seat/row pitch, row direction, fit warnings, grow-to-fit, row/seat numbering and divide-with-aisles.
5. Verify duplicate/delete for sections, rows, tables, seats and linked metadata, including Structure-tree focus and keyboard navigation.
6. Compare private draft preview against the public buyer renderer in 2D and 3D; test floor/zone filters, seat details, WebGL fallback and module MIME types.
7. Test real touch hardware and at least one screen-reader workflow; record actual WordPress/PHP/browser versions, device sizes, screenshots, outcomes and defects.

## Follow-on feature priorities after acceptance

- Complete remaining import workflows: SVG/DXF and paste-from-AI validated JSON.
- Add multi-section batch seat planning (2–60 sections) and complete remaining repeat/split/mirror workflows.
- Finish general editor settings and media/360 panorama management.
- Complete the reference-plan tracing workflow and assess AI Copilot separately.

## Release safeguards

- Keep SeatCanvas standalone until the editor/admin and buyer preview are QA-approved.
- Do not add LatePoint, booking, inventory holds, ticket purchasing or payments during SC-17.
- Do not push directly to `main`; use feature branches and reviewable PRs.
- No PR merge or production deployment without fresh explicit approval.
- Keep hosted staging, real-device, cross-browser and screen-reader results separate from GitHub CI claims.
