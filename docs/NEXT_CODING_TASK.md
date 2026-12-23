# Next coding task: SC-17 hosted-staging and cross-device acceptance

**Current branch:** `feature/sc-16-browser-acceptance-stabilization`, based on `feature/premium-editor-buyer-ui`.

**Current state:** SC-14 editor/buyer visual shell, bulk seat-planning helpers, and SC-15 buyer module MIME-type fix are implemented on the premium branch. SC-16 addresses the Structure-tree context regression after deletion, adds an E2E regression assertion, corrects the stale `.mjs` syntax-check paths left by SC-15, and adds a package workflow for plugin version 0.1.7. Wait for the latest SC-16 GitHub Actions runs to finish before treating this branch as validated.

## SC-17 priorities

1. Install the validated SC-16 package on a disposable hosted WordPress staging site; do not use production.
2. Exercise the complete editor workflow: create chart from blank/template/import, configure categories, add floors/zones/sections, draw/drop, move, resize, rotate, duplicate/delete, undo/redo and autosave.
3. Verify bulk seat planning for target capacity, exact row count, seat/row pitch, row direction, fit warnings, grow-to-fit, row/seat numbering and divide-with-aisles.
4. Verify duplicate/delete for sections, rows, tables, seats and linked metadata, including Structure-tree focus and keyboard navigation.
5. Compare private draft preview against the public buyer renderer in 2D and 3D; test floor/zone filters, seat details, WebGL fallback and module MIME types.
6. Test real touch hardware, Safari and Firefox; test at least one screen-reader workflow.
7. Record actual WordPress/PHP/browser versions, device sizes, screenshots, test outcomes and any defects.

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
