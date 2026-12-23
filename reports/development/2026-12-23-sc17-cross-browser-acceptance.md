# Development report: SC-17 cross-browser acceptance automation

- Date: 2026-12-23
- Branch: `feature/sc-17-cross-browser-acceptance`
- Base: `feature/sc-16-browser-acceptance-stabilization`
- Scope: CI automation only; no product runtime behavior changed.

## Changes

- Playwright now selects its browser engine through the validated `PLAYWRIGHT_BROWSER` environment variable; Chromium remains the local default.
- GitHub Actions runs the disposable WordPress Playground acceptance suite in a three-engine matrix: Chromium, Firefox and WebKit.
- Each engine gets a separate diagnostic artifact.
- The existing JavaScript unit suite is run in every matrix job.
- Updated `docs/NEXT_CODING_TASK.md` to distinguish CI browser-engine coverage from hosted WordPress staging, physical-device and screen-reader acceptance.

## Validation boundary

The matrix has been committed and CI is expected to run on this branch. Do not claim Firefox or WebKit passed until their respective GitHub Actions jobs complete successfully. The existing SC-16 Chromium result remains the baseline.

Hosted staging, real touch hardware, actual Safari/Firefox installations and screen-reader testing remain outstanding. No live WordPress site was modified.

## Safeguards

- No merge to `main`.
- No production deployment.
- SeatCanvas remains standalone; no LatePoint, booking, inventory, checkout or payment integration.
