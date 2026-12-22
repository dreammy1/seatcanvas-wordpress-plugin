# Development report: SC-08 buyer mobile camera gesture hardening

- Date: 2026-12-22
- Branch: `feature/sc-08-mobile-pinch-camera`
- Implementation commit: `e0a2f1298bccbf58f504fd9bff26f01ec1826a03`
- Task ID: SC-08
- Environment: WordPress staging not configured; PHP/database/browser/touch-device versions unavailable; LatePoint intentionally out of scope.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Capture the live camera state and midpoint when the second pointer arrives | Pass | `assets/buyer/seatcanvas-buyer-3d.mjs` uses `capturePinchBaseline`. |
| Calculate pinch zoom, pitch and twist from the captured baseline | Pass | Pure calculation in `assets/buyer/seatcanvas-buyer-gestures.mjs`. |
| Pan with midpoint movement and clamp to venue bounds | Pass | Renderer applies midpoint delta to the baseline target and clamps X/Z. |
| Preserve twist threshold and camera limits | Pass | Helper retains a 10-degree threshold and receives renderer distance/pitch limits. |
| Resume one-pointer navigation cleanly after pointer-up/cancel | Pass | Remaining pointer drag origin is rebased after either event. |
| Add deterministic unit coverage | Pass | `tests/js/seatcanvas-buyer-gestures.test.js` covers baseline, zoom, pan, pitch, twist, clamping and invalid inputs. |
| WordPress/browser/touch-device verification | Blocked | No staging WordPress environment or attached touch-device/browser test environment is configured. |

## Changes

- Added pure pinch gesture baseline and camera-calculation helpers.
- Fixed stale first-pointer camera state being reused when the second pointer arrives.
- Added pinch-midpoint panning, bounded by the existing venue target limits.
- Rebased the active pointer after pointer-up and pointer-cancel to avoid a stale-coordinate jump when returning to one-finger panning.
- Added five Node tests and updated `docs/NEXT_CODING_TASK.md` with SC-08 scope and follow-up QA.

## Checks run

| Command or test | Result | Notes |
|---|---|---|
| GitHub Actions code-check workflow | Pass | PR run [#460](https://github.com/dreammy1/seatcanvas-wordpress-plugin/actions/runs/51018611076) completed successfully: PHP lint, JavaScript syntax checks, all 27 Node tests (27 pass / 0 fail), and Composer validation. Composer reports the existing non-blocking missing-license warning. |
| Local Node test command | Not run | No local repository checkout/runtime was available through this connected GitHub workflow. |
| WordPress activation / REST smoke test | Blocked | No staging site is configured. |
| Browser visual / mobile touch QA | Blocked | No browser or touch-device test environment is configured. |
| PHPUnit | Not run | A WordPress test suite is not configured in this environment. |

## Known gaps and risks

- This change is code-level gesture hardening; it is not proof of real-device pinch behavior.
- Pinch midpoint movement is translated into camera-target movement using the renderer's existing world-units-per-pixel pan scale. It still requires visual calibration on representative venue dimensions.
- Full WordPress runtime, WebGL context-loss, screen-reader, responsive, mobile touch and large-chart performance QA remain outstanding.
- Buyer selection remains local preview only; no inventory, holds, pricing, reservation or checkout is enabled.
- No live WordPress site was changed.

## Next suggested task

- Run WordPress/browser/touch QA on staging, then continue the 3D venue-fidelity pass. Keep standalone pricing and inventory contracts ahead of any checkout implementation.
