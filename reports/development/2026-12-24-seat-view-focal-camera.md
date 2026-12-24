# Development report: Buyer eye-level focal camera

- Date: 2026-12-24
- Branch: `feature/arena-reference-experience`
- Source commit: `78d941a870869efa2a54c6b4942cb2b6aae9f6b4` (camera implementation)
- Pull request: [#25](https://github.com/dreammy1/seatcanvas-wordpress-plugin/pull/25)
- Plugin version: 0.1.18
- Environment: Local source review and JavaScript/PHP syntax checks. Staging currently has SeatCanvas 0.1.17; 0.1.18 has not yet been installed.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Eye-level view faces the chart focal point and aims down from elevated seats | Pass in source | Camera direction now derives from the full 3D eye-to-focal-point vector |
| Chair fronts and seat-view camera share the focal-point orientation | Pass in source | Corrected local chair-back axis conversion in `assets/buyer/seatcanvas-buyer-3d.js` |
| Camera clears the selected seat back and armrests | Pass in source | Eye position moves a bounded distance forward along the seat's viewing direction |
| Staging confirms the corrected seat view for multiple seats | Not tested | Requires installing 0.1.18 and opening the QA draft in staging |

## Changes

- Corrected the focal-point rotation conversion so procedural chairs face the world-space pitch, court or stage target.
- Set the initial eye-level view to aim at the chart focal point, including its downward vertical angle from upper tiers. Uses the nearest authored stage only when no focal point exists.
- Added a small bounded forward offset to the seat eye position and retained it during adjacent-seat camera updates.
- Bumped the plugin and buyer-module cache version to 0.1.18.
- Built [seatcanvas-0.1.18-view-from-seat.zip](../../../../outputs/seatcanvas-0.1.18-view-from-seat.zip), SHA-256 `6582136FE909D6D9700CDEFE252CA288D87E0D35323D6D0F88AF9CFC90657290`.

## Checks run

| Command or test | Result | Notes |
|---|---|---|
| `node --check assets/buyer/seatcanvas-buyer-3d.js` | Pass | Syntax only |
| `node --check assets/buyer/seatcanvas-buyer.js` | Pass | Syntax only |
| `node --check assets/editor/seatcanvas-editor.js` | Pass | Syntax only |
| `php -l seatcanvas.php` | Pass | Bootstrap syntax only |
| `git diff --check` | Pass | No whitespace errors |
| ZIP listing | Pass | One `seatcanvas/` root with bootstrap, PHP includes, editor/buyer assets and Three.js vendor files |
| Automated unit and browser tests | Not run | No test run requested; hosted visual verification is still pending |

## Known gaps and risks

- The corrected camera composition has not yet been observed in the hosted browser on 0.1.18. Seat spacing, obstructed views and camera angle across different venue layouts still need visual review.
- Physical-device and screen-reader testing remain outstanding.
- Ticket prices, seat holds and checkout were not part of this camera fix.

## Next suggested task

Install 0.1.18 on the staging WordPress site, open the isolated QA chart, and inspect View from here from lower and upper seating sections.
