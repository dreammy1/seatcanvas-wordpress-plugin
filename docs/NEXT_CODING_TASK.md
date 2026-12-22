# Next coding task: SC-07 standalone 3D buyer experience

**Status:** First implementation vertical slice is in [Draft PR #10](https://github.com/dreammy1/seatcanvas-wordpress-plugin/pull/10). Review and WordPress/browser QA remain open. Do not merge without explicit approval.  
**Branch:** `feature/sc-07-buyer-3d-experience`  
**Design source:** `docs/product/seatcanvas-3d-buyer-implementation.md` and `docs/product/frontend-3d-buyer-ux-requirements.md`.

## User reference examples

The buyer 3D view must follow the same interaction and visual type as:
- `docs/product/Screenshot 2026-12-19 060048.png` — 3D arena overview.
- `docs/product/Screenshot 2026-12-19 060132.png` — seat details and ticket/selection sidebar.
- `docs/product/Screenshot 2026-12-19 060210.png` — eye-level view from a seat.

## Implemented first slice

- Public buyer shortcode: `[seatcanvas_buyer chart="123"]`.
- Public read-only REST route returns a buyer-safe allow-list from the last published revision. Saving a new unpublished draft does not remove the previously published chart from the buyer view; archiving does.
- Buyer starts in 2D; Three.js r188 is locally vendored and lazy-loaded only after 3D is selected.
- 2D canvas and 3D renderer share canonical seat IDs and one selection Set.
- 3D scene includes chart-derived section floors, instanced category-color chair meshes, stage/shape primitives, section/row labels, dark arena lighting, warm roof lights for seat-view mode and camera/seat-view controls.
- Buyer HUD includes floor/zone filtering, accessible-seat filtering, seat details, selected-seat tray and a clearly disabled checkout placeholder.
- Keyboard users have a searchable native seat-button list; WebGL failures fall back to the 2D view.
- Initial buyer core Node tests cover canonical ID mapping, visibility, labels, categories, section bounds and floor/tier/slope geometry.

## Constraints and outstanding work

- Buyer selection is a local preview only. No server hold, reservation or purchase is made.
- The current schema has no event-authoritative price or live sold/held inventory source. Do not invent prices, sold states or checkout functionality.
- Visual fidelity still needs a dedicated pass for arena facade ribs, concrete risers, rails, rink/stage/tunnel details and the full reference camera composition.
- Panorama/media hierarchy, best-seat suggestions, SDK/analytics, worker geometry and validated large-chart performance remain outstanding.
- WordPress runtime, browser/touch and assistive-technology QA have not been run. PHPUnit requires a configured WordPress test suite.
- Keep LatePoint and all other booking/payment providers out of scope until standalone SeatCanvas is complete and QA-approved.
- Do not deploy to the user's live WordPress site. No staging site is configured.
- PR #9 (SC-06 derived-key prototype) remains separate and open. Its row+ordinal derived keys are not canonical inventory IDs; this buyer implementation uses existing canonical schema-v1 seat IDs instead.

## Next development priority

Run the first WordPress/browser integration QA on a staging environment, then refine the 3D model against the three buyer references. Before any price, sold/held state or checkout UI is enabled, design a standalone server-authoritative inventory and pricing contract with idempotent holds and clear expiry semantics.

## Validation

The GitHub Actions code-check workflow is the static/Node baseline. Its latest result is recorded in the dated SC-07 development report. Do not describe these checks as WordPress runtime or browser QA.
