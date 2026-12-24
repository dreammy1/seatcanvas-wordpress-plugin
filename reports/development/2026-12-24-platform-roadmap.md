# Development report: Platform roadmap

- Date: 2026-12-24
- Task: Owner requested a future SDK and subscription roadmap
- Branch: `docs/platform-sdk-commercial-roadmap`
- Environment: Documentation review in the local repository

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Cover hosted SDK and standalone WordPress | Pass | `docs/seatcanvas-platform-roadmap.md` |
| Describe usage billing and licensing | Pass | Commercial model section |
| Define delivery and scale gates | Pass | Delivery phases and performance sections |

## Changes

Added the platform roadmap and linked it from the standalone roadmap. The plan
preserves current implementation priorities and marks commercial terms as proposals.

## Checks run

Documentation and links were reviewed against the existing roadmap. No runtime
tests were run because this change contains documentation only.

## Known gaps and risks

Pricing thresholds, service objectives, licensing terms and the 200,000 seat
target require validation and owner approval. No hosted service was implemented.

## Next suggested task

Complete the current WordPress booking lifecycle and record platform architecture
decisions before starting the hosted pilot.
