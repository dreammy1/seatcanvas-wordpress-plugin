# SC-05 — Hockey Arena import preview contract

## Status
First implementation slice: authenticated, read-only preview endpoint and source inspector. Canonical conversion and commit are deliberately not implemented.

## Endpoint
- `POST /wp-json/seatcanvas/v1/imports/hockey-arena/preview`
- Requires the existing `edit_seatcanvas_charts` capability and normal WordPress REST authentication/nonce.
- Request body: `source` (decoded SeatLayer-style export object), optional `floor_mapping` (source zone ID to user-confirmed floor label).
- Response reports source name/version, row/section/shape counts, seats described by rows, accessibility override count, category/zone counts, source byte size, estimated canonical object count, missing floor mappings, issues, and explicit preview-only/commit flags.
- No chart, revision, UUID mapping, or database record is created.

## Fixture facts and hard limits
The original Hockey Arena fixture contains 510 rows, 45 sections, 37 shapes, 11,948 described seats, 6 categories, 3 zones, and 48 wheelchair-accessibility overrides. The current canonical chart validator permits at most 10,000 objects and 1 MB of serialized chart data. Expanding every row to individual seat objects plus row, section and shape objects estimates 12,540 canonical objects before any additional wayfinding or metadata objects. Therefore this fixture cannot be safely committed under the current object-count limit. The preview must surface this blocker and must never truncate seats.

## Required next work
1. Resolve the canonical scale contract: either a deliberate schema/validator/storage limit increase with performance tests, or a supported compact row/seat-run representation that buyer rendering and selection can consume without lossy expansion. Do not simply raise limits without memory, request-size, and editor performance tests.
2. Define stable source-ID-to-canonical-UUID mapping and repeat-import update semantics.
3. Require explicit floor assignment for each zone; do not infer floors from zone labels.
4. Implement row-to-seat geometry expansion only after verifying the exact source row-curve formula against fixture coordinates and round-trip samples.
5. Map section outlines, rink/shape geometry, accessibility overrides, categories and source metadata without losing source IDs.
6. Keep category prices outside chart geometry metadata; use a separate pricing configuration.
7. Add a field-level loss report and require confirmation before a future commit endpoint.
8. Run PHPUnit against a configured WordPress test suite and add browser preview/import E2E coverage.

## Safety boundary
The preview endpoint is read-only. No live WordPress site is modified by this development work. LatePoint remains out of scope until standalone SeatCanvas is complete and QA'd.
