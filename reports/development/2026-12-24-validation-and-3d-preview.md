# Development report: SC validation and 3D preview refinement

- Date: 2026-12-24
- Branch: `fix/editor-validation-metadata`
- Source commit: `478b2e532f0bba42ca0dd55c0a037f2fcc2c70e0`
- Pull request: https://github.com/dreammy1/seatcanvas-wordpress-plugin/pull/24
- Plugin version: 0.1.10
- Environment: PHP 8.3, WordPress Playground with latest WordPress and Chromium. Hosted WordPress staging was updated and checked in the browser. No physical device or screen reader was tested.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Explain and fix the false metadata validation issue | Pass | Existing staging draft loaded with zero issues after the update |
| Make validation details discoverable | Pass | Expandable panel, close button and Escape/focus regression test |
| Improve 3D presentation and controls | Partial | Shared shaped chair backs and cushions, armrests, studio backdrop, sloped section surfaces and preview camera controls |
| Match all supplied reference screens and complete every documented feature | Not verified | Nine reference screenshots reviewed. Full populated-venue visual comparison and feature-by-feature acceptance remain open |

## Changes

- Preserve empty metadata and seat attribute objects when storing revisions and serving existing drafts.
- Show all validation messages in an expandable panel with keyboard dismissal and correct singular labels.
- Refine instanced chair geometry, add armrests, use a studio backdrop and align section surfaces and rails with configured slopes.
- Add dark preview chrome and working reset and zoom controls.
- Retain the prior 0.1.8 and 0.1.9 installable builds and package 0.1.10.

## Checks run

| Command or test | Result | Notes |
|---|---|---|
| PHP lint on includes, tests and bootstrap | Pass | PHP 8.3 |
| 
ode --check` on changed JavaScript | Pass | Editor and buyer renderer |
| 
pm.cmd run test:unit` | Pass | 77 tests |
| 
pm.cmd run test:e2e` | Pass | 3 Chromium tests before the final preview controls were added |
| 
pm.cmd run test:e2e -- --grep "published buyer shortcode"` | Pass | Repeated after slope changes |
| 
pm.cmd run test:e2e -- --grep "Validation details survive"` | Pass | Repeated after final preview controls, including WebGL canvas and reset/zoom |
| PHP standalone JSON round trip | Pass | Empty object and list shapes |
| WordPress PHPUnit integration suite | Not run | WP_TESTS_DIR is not configured |
| ZIP integrity and bootstrap version | Pass | One seatcanvas root, 0.1.10 |
| Hosted staging browser | Pass | WordPress reported update success, old draft showed zero issues, 3D preview and controls appeared |

## Known gaps and risks

The hosted draft has sparse geometry. The preview was visibly less detailed than the populated arena references. Exact visual parity, dense venue performance, all editor settings, physical touch, screen readers and the full cross-browser matrix remain unverified. The public buyer browser test permits the documented 2D fallback. No booking or payment integration was exercised.

## Next suggested task

Create a representative populated arena fixture and compare overview, selected-seat and eye-level screens against the reference images. Track each remaining editor and buyer requirement with its own acceptance evidence.

