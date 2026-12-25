# Development report: ED-GUIDES Smart guides and seating studio

- Date 2026-12-24
- Branch `feature/smart-guides-seating-studio`
- Base `feature/editor-precision-audit`
- Draft PR [#32](https://github.com/dreammy1/seatcanvas-wordpress-plugin/pull/32)
- Implementation commit `b4d0895868d709a15a2c76f1fa646eed99cb5c0d`
- Task ID ED-GUIDES
- Environment Windows, Node 24, PHP 8.3, Chromium, WordPress Playground with WordPress latest and its local database. LatePoint was not required.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Snap selections to object edges/centres or configurable grid during drag | Pass | Unit tests and WordPress Chromium workflow |
| Allow temporary bypass and retain settings | Pass | Code path and unit coverage for snapping; browser test verifies saved grid settings. Alt bypass has not been exercised on physical devices. |
| Preview bowed rows and insert editable seats | Pass | Unit geometry checks and browser save/reload of 40 seats |
| Preserve linked movement and existing editor workflows | Pass | Six editor Chromium tests passed |
| Full visual, touch and screen-reader acceptance | Not tested | Requires dedicated device and assistive technology testing |

## Changes

- `assets/editor/seatcanvas-studio-layout.js` provides indexed snap targets,
  bounded bow planning and boundary/cut-out checks.
- `assets/editor/seatcanvas-editor.js` integrates drag guides, saved local
  preferences, bowed fill preview and normal undo/save behavior.
- `includes/class-seatcanvas-editor-admin.php` and editor CSS provide the
  settings dialog and fill controls.
- `seatcanvas.php` advances the version to 0.1.24.
- Unit and browser tests cover the new planner, snapping and persistence.
- [User guide](../../docs/editor-smart-guides-seating-studio.md) describes use and limits.

## Checks run

| Command | Result | Notes |
|---|---|---|
| `npm.cmd run test:unit` | Pass | 102 tests, 0 failures |
| `node --check assets/editor/seatcanvas-editor.js` and `node --check assets/editor/seatcanvas-studio-layout.js` | Pass | JavaScript syntax |
| `php -l includes/class-seatcanvas-editor-admin.php` | Pass | PHP syntax |
| `npm.cmd run test:e2e -- tests/e2e/editor.spec.mjs` | Pass | 6 Chromium WordPress Playground tests |
| `npm.cmd run test:e2e -- --grep 'smart guides and bowed seating'` | Pass | Rechecked after adjusting grid anchoring |
| `git diff --check` | Pass | Whitespace check |

The full browser suite ran before the final grid-anchor adjustment. The focused
browser test and unit suite ran after it.

## Known gaps and risks

- Bowed rows use a common horizontal section axis. Radial focal-point layouts,
  independent aisle placement and batch generation remain planned.
- Generated positions are editable but do not yet retain live parametric
  constraints for later regeneration. Inventory-aware seat-count migration
  remains a separate task.
- Smart guides apply to movement. Rotation snapping, distance labels and rulers
  remain open. Grid settings are browser-local.
- No staging deployment, physical-device testing or full screen-reader
  acceptance was performed.

## Next suggested task

Implement inventory-aware regeneration with a preview of retained, added and
removed seat IDs, followed by focal-point-driven radial layouts and aisle planning.
