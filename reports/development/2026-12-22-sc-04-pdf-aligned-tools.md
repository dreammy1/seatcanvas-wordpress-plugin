# SC-04 development report — PDF-aligned editor tools and geometry

**Date:** 2026-12-22  
**Source:** User-provided SeatLayer Editor Studio / Buyer Experience reference PDF  
**Branch:** `feature/sc-04-polygon-vertex-editing`  
**PR:** #6

## Delivered

### Tool rail and shortcuts
- Reorganized the rail into Selection, Sections, Seating, Venue & Wayfinding and Tagging groups.
- Added seat select, select similar, brush selection, category painter, seat-type painter, focal-point placement, typed wayfinding markers and step-free route drawing.
- Implemented the documented shortcut map: V, C, M, A, H/Space, O, R, T, B, G, F, X, W, P, Y, N, ?, Ctrl+K.
- Help (?) presents the shortcut reference; Quick search (Ctrl+K) filters editor actions. The reference-plan Trace tool (K) is disabled and explains the secure private PDF/image upload dependency.

### Schema and inspectors
- Added optional `pluginExtensions` support to the canonical schema, PHP validator and live editor validator.
- Added focalPoint, sections3D (tier, slope preset/degrees and front elevation), per-seat attributes (seat type tags, aisle flag, view-from-seat URL) and wayfinding marker/step-free route validation.
- Added section inspector presets Flat 0°, Gentle 8°, Stadium 22°, Steep 30°, slope 0–45°, tier 0–3, elevation in metres and automatic elevation metadata.
- Added the rectangular section curve slider (-100 to 100). Positive values bow the top/bottom boundaries outward; negative values bow them inward. The sampled boundary is used by drawing, hit testing and bulk fill. Curved custom polygon editing remains vertex-based; the rectangle curve slider is disabled on polygons.
- Added geometry helper support and tests for rotated curved section boundaries.

### Existing editor features retained
- Polygon vertex editing, object resize/rotate, contextual inspectors, tables/booths/GA/aisles/entrances, repeat/mirror/split rows, validation chip, category assignment and rectangular/polygon bulk fill.

## Validation
- Seven Node geometry tests passed in GitHub Actions, including polygon fill, concave boundary rejection, invalid inputs, diagonal/rotated seat collisions, curved boundary direction, curved bulk fill and rotated curved boundary geometry.
- GitHub Actions run 50915774283 (push) and 50915781732 (pull request) passed PHP lint, editor JavaScript syntax checks, Node tests and Composer validation for head `4b108836cbd837855ce09207cc9931fab067e81c`.
- PHPUnit regression test cases have been added to the WordPress test suite but are not executed by the current workflow.
- No WordPress staging/runtime test, browser E2E, touch or visual QA was available. No production WordPress site was modified.

## Still open
- Secure private reference-plan upload and tracing/seat detection.
- True polygon/round cut-outs, section join/divide workflows, more advanced curves and row-direction/numbering configuration.
- Media hierarchy and panorama ingest.
- Buyer 2D, inventory/holds and buyer 3D are later standalone milestones. LatePoint remains deferred until standalone acceptance.
