# Next coding task: SC-08 buyer mobile camera gesture hardening

**Status:** Implemented on `feature/sc-08-mobile-pinch-camera`; pull request and automated validation are pending.  
**Design source:** `docs/product/frontend-3d-buyer-ux-requirements.md` and `docs/product/seatcanvas-3d-buyer-implementation.md`.

## Context

SC-07 is merged into `main`. Its buyer renderer supports one-finger pan, two-finger pinch zoom, pitch and twist, but the first implementation reused the one-finger camera snapshot when the second pointer arrived. This could cause a zoom discontinuity. Lifting or cancelling one pointer could also leave the remaining pointer attached to an old drag origin.

## Acceptance criteria

- [x] Capture the camera distance, pitch, yaw and gesture midpoint when the second pointer arrives.
- [x] Calculate zoom and pitch from that pinch baseline, not from the first pointer's earlier state.
- [x] Pan the camera target with pinch-midpoint movement and clamp the target inside the existing venue bounds.
- [x] Preserve the ten-degree twist threshold and existing distance/pitch limits.
- [x] Rebase the remaining pointer after pointer-up or pointer-cancel so one-finger panning resumes without a jump.
- [x] Add deterministic Node tests for baseline capture, midpoint movement, pitch, twist threshold, clamping and invalid inputs.
- [ ] Verify the behavior on actual touch hardware and a WordPress staging page.

## Constraints

- Keep the buyer's default view in 2D and keep Three.js lazy-loaded.
- Keep canonical seat IDs unchanged.
- This remains a local buyer-preview interaction. It does not hold, reserve or sell seats.
- Do not add guessed prices, sold states or checkout behavior.
- Keep LatePoint and payment-provider integrations out of scope.
- Do not deploy to the live WordPress site.

## Validation

The Node tests are included in `tests/js/*.test.js` and therefore run in the existing GitHub Actions code-check workflow. Record the exact workflow result in the SC-08 development report. WordPress runtime, browser/touch hardware, accessibility and PHPUnit checks remain separate; they must not be inferred from static CI.

## Next development priority

Run WordPress/browser QA on a configured staging environment, then continue the reference-driven 3D venue-fidelity pass (arena shell/facade, tier risers, rails and stage/tunnel details). Design standalone server-authoritative inventory and pricing contracts before enabling availability, holds or checkout.
