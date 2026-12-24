# Development report: interactive buyer seat preview

- Date: 2026-12-24
- Task ID: Buyer seat card and 3D buyer experience
- Branch: feature/arena-reference-experience
- Source commits: b3c78928fa23cc5df952ebdb55732589453bbf4f and d5b8ccdb15c94f8ba2b4caccb8f31f7fe45e710a
- Draft PR: https://github.com/dreammy1/seatcanvas-wordpress-plugin/pull/25
- Environment: WordPress Playground, PHP 8.3, Chromium, Node. Hosted WordPress staging browser checked separately. No physical device or screen reader tested.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Seat click opens buyer card | Pass locally | Browser test exercises a 3D seat click, card, price and selection |
| Seat view and panorama | Pass locally | Browser test exercises procedural view and synthetic panorama |
| Buyer controls | Pass locally | Unit tests cover prices, seat suggestions and panorama resolution |
| Hosted staging | Partial | 0.1.16 installed successfully; staging exposed a mixed cached module import failure. 0.1.17 versions imports to correct it |
| Exact visual reference match | Partial | Procedural materials and lighting differ from the references |

## Changes

- Added shared draft buyer card and connected 2D and 3D selection, pricing and seat views.
- Added category prices, currency, contiguous seat suggestions, camera interaction and optional instanced crowd.
- Added Media Library panorama assignment and hierarchical fallback to procedural seat view.
- Added versioned buyer module imports in 0.1.17 after hosted testing revealed stale cached dependencies.
- Updated the installable ZIP and retained the previous release.

## Checks

| Command or test | Result | Notes |
|---|---|---|
| npm.cmd run test:unit | Pass | 87 tests |
| PHP lint and node --check | Pass | Changed files |
| git diff --check | Pass | No whitespace errors |
| Hosted staging 0.1.16 | Partial | WordPress update succeeded; buyer preview failed to import formatBuyerPrice from cached core |
| Hosted staging 0.1.17 | Not run | Replacement confirmation requested |
| npm.cmd run test:e2e | Pass | 5 Chromium WordPress Playground tests, 7.2 minutes |

## Known gaps

- Live inventory, hold and checkout are not connected. Prices are chart defaults.
- Actual Media Library upload and public panorama on hosted staging remain untested.
- Physical touch, screen readers, large venue benchmarks and a complete browser matrix remain untested.
- Exact reference fidelity remains unverified. The procedural rendering differs in materials, lighting and architectural detail.

## Release

- Version 0.1.17, source d5b8ccdb15c94f8ba2b4caccb8f31f7fe45e710a.
- ZIP SHA256 373acad1ef13dfbce65a7b3b701eaec1419cd45525b773ff3788b5295a1e9898.
- Staging QA draft created as QA Buyer Card 0.1.16. It remains a draft.
