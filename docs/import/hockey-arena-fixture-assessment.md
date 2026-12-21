# Hockey Arena fixture compatibility assessment

**Source file:** User-uploaded `hockey-arena.json`  
**Reviewed:** 2026-12-21  
**Purpose:** Preserve a concrete, representative venue fixture for editor and future importer/renderer tests.

## Inventory observed
- Venue name: Hockey Arena; venue type: MIXED.
- 6 categories: Lower Centre Ice (95), Lower Corner (70), Lower End (55), Club Seats (150), Upper Centre (40), Upper End (28).
- 3 zones: Lower Bowl, Club Level, Upper Tier.
- 592 objects total: 510 row objects, 45 section objects and 37 shape objects.
- 11,948 seats are described by row seatCount values; row sizes range from 4 to 58 seats.
- 45 sections: 37 `rakedRows` and 8 `flat`.
- 37 shapes: 33 polygons and 4 rectangles.
- 48 wheelchair-accessibility overrides are present.
- Rink surface geometry, category colors, zone colors, row rotation/curve, seat spacing, seat numbering starts and section outlines are represented.

## Important source fields to preserve
- Venue: `version`, `name`, `venueType`, `focalPoint`.
- Categories: `key`, `label`, `color`, `price`, `seatGlyph`.
- Zones: `id`, `label`, `color`, `focalPoint`.
- Row objects: `id`, `label`, `displayLabel`, `origin`, `rotation`, `curve`, `seatCount`, `seatSpacing`, `categoryKey`, `seatLabelStart`, `overrides`.
- Section objects: `id`, `label`, `zone`, `surfaceKind`, `color`, `outline`, `height`, `rake`, `displayLabel`, `entrance`.
- Shape objects: `id`, `kind`, `points` or rectangle geometry, `fill`, `label`, `role`, `stageKind`.

## Why it is not directly valid as SeatCanvas schema v1
SeatCanvas v1 requires `schema_version`, a `chart` object, `floors`, `zones`, `sections`, `objects` and `metadata`. This fixture instead has `version`, `name`, `venueType`, `categories`, `focalPoint`, `zones` and a heterogeneous `objects` array. It has no explicit floor records; zone and object IDs are source-specific strings rather than the UUID format required by the current validator; rows encode a generated seat run rather than explicit seat objects; sections are also stored inside `objects`.

A direct POST to the current chart API would therefore fail validation. No attempt was made to bypass the validator or store this source document as a canonical chart.

## Required importer design (future SC-05)
1. Parse the source format into a separate import-preview model; do not mutate the canonical document during parsing.
2. Create an explicit floor mapping. The current fixture has three zones but does not identify which floor each zone belongs to; the importer must either use a user-confirmed floor assignment or preserve a documented default mapping rather than silently guessing.
3. Convert each source zone/section/row/shape into canonical entities and preserve the original source ID in namespaced import metadata.
4. Generate stable UUIDs and persist a source-ID → canonical-ID map so repeated imports/updates do not regenerate identity.
5. Expand each row into individual seat objects, preserving row seatCount, seatSpacing, origin, rotation, curve, categoryKey, seatLabelStart and accessibility overrides. Seat IDs must remain stable across later geometry/label edits.
6. Map source section zone references and polygon outlines to canonical section records/geometry.
7. Preserve stage/rink shape kind, points, fill, role and stageKind as renderer-supported geometry/extensions.
8. Preserve category labels/colors and map prices to a separately defined pricing configuration; chart geometry category metadata must not silently become authoritative checkout pricing.
9. Produce a field-by-field import report for unsupported or lossy fields and require confirmation before committing.
10. Add round-trip and semantic-preservation tests covering counts, labels, coordinates, colors, category assignment, curves and accessibility metadata.

## Current decision
Use the fixture as a read-only design/test reference in SC-04. Implement an explicit, preview-first adapter in SC-05. Do not claim SeatLayer export compatibility until the adapter passes tests against this exact fixture and additional representative fixtures.
