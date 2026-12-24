# SeatCanvas canonical chart document — schema version 1

**Status:** Implementation contract for the standalone editor and buyer renderer.  
**Schema identifier:** \`seatcanvas.chart/1\`  
**Storage:** A complete chart document is stored in an immutable revision. Runtime inventory and buyer selections are not stored in this document.

## Design rules

1. A chart document describes venue geometry and stable identities, not live booking state.
2. IDs are opaque UUID strings. Once assigned, a seat ID is never regenerated because a row is moved, rotated, renumbered, resized or restyled.
3. A deliberate delete followed by a new seat creation creates a new ID. Renumbering changes the visible label/number, not identity.
4. Published revisions are immutable snapshots. Editing after publication creates a new draft revision.
5. Coordinates use the chart's declared unit (\`px\` or \`m\`). The origin is the top-left of the chart plane; positive X points right and positive Y points down. Rotation is clockwise in degrees.
6. Floor/zone/section/row relationships use IDs, not array positions or display labels.
7. 2D and 3D renderers consume the same objects and IDs. A 3D mesh is a presentation of an object, never its identity.
8. Availability, price, hold token, purchaser, order, registration, ticket and payment data are runtime/provider data. They must not be embedded in a published chart document.
9. Unknown optional extension data may be preserved by import/export adapters, but unsupported fields must be reported before import is committed.
10. The schema version changes only for a breaking document-contract change. Additive optional fields remain within version 1 when backwards-compatible.

## Top-level document

| Property | Type | Required | Meaning |
|---|---|---:|---|
| \`schema_version\` | integer | yes | Must equal \`1\`. |
| \`chart\` | object | yes | Chart identity, title, unit, dimensions and optional description. |
| \`floors\` | array | yes | Venue levels. Empty is valid for a newly-created chart. |
| \`zones\` | array | yes | Named logical areas; each references a floor. |
| \`sections\` | array | yes | Buyer-visible sections; each references a floor and optionally a zone. |
| \`objects\` | array | yes | Geometry entities: seats, rows, tables, booths, general-admission areas, aisles, stages, labels, shapes, entrances and wayfinding markers/routes. |
| \`metadata\` | object | yes | Namespaced editor/import metadata; no customer or transaction data. |

## Identity and relationships

- Every floor, zone, section and object has a unique \`id\` within the document.
- \`zone.floor_id\` and \`section.floor_id\` must reference an existing floor.
- \`section.zone_id\`, when present, must reference an existing zone.
- An object's optional \`floor_id\`, \`zone_id\` and \`section_id\` must reference existing records.
- A row's \`seat_ids\` must reference seat objects. A seat's optional \`row_id\` must reference a row object.
- References are validated on save and import. Deleting a referenced parent requires an explicit reassign/delete preview; the server must not silently orphan child seats.

## Geometry object contract

Each item in \`objects\` has \`id\`, \`type\` and \`geometry\`. Geometry has numeric \`x\` and \`y\`; optional \`width\`, \`height\` and \`rotation\` are finite numbers. Width/height cannot be negative. Type-specific properties are:

- \`seat\`: \`label\`, optional \`row_id\`, \`seat_number\`, \`category_id\`, \`accessible\`.
- \`row\`: \`label\`, \`seat_ids\`, optional \`row_style\`.
- \`table\` / \`booth\`: \`label\`, optional \`capacity\`, \`seat_ids\`, \`category_id\`.
- \`aisle\`, \`stage\`, \`shape\`, \`label\`, \`entrance\`: renderer-specific geometry and optional \`label\`/style properties.
- Optional \`floor_id\`, \`zone_id\`, \`section_id\`, \`name\`, \`locked\`, \`visible\`, \`z_index\` and \`style\` are presentation/editor attributes.

All object types share the same ID namespace. A seat ID must remain stable when its geometry or visible number changes.

## SeatCanvas plugin extensions

The optional top-level `pluginExtensions` object keeps rendering and accessibility attributes on the same immutable chart revision without introducing booking or inventory data.

- `focalPoint`: shared `x`, `y`, `z` numeric anchor for seat orientation and future 3D inspection.
- `sections3D[]`: section UUID plus optional zone UUID, tier (0–3), slope preset (`flat`, `gentle`, `stadium`, `steep`), slope degrees (0–45), front elevation in metres, boundary cut-out descriptors and an optional media override object. The documented preset angles are Flat 0°, Gentle 8°, Stadium 22° and Steep 30°.
- `seatAttributes[seat_uuid]`: optional type tags (`standard`, `wheelchair`, `companion`, `aisle_transfer`, `limited_view`, `premium`), an aisle flag and an optional view-from-seat URL. The UUID key must resolve to a seat object in the same chart.

Wayfinding is represented by an object of type `wayfinding` with a required `wayfinding_type` (`gate`, `step_free_route`, `exit`, `stairs`, `lift`, `toilet`, `other`). A step-free route requires at least two finite coordinate points in `geometry.points`. Public routing, route accessibility analysis and media storage are separate capabilities; the editor's current markers are chart geometry, not a route solver.

These fields are derived from the uploaded editor/buyer experience plan. Their presence does not establish a completed buyer-side 3D renderer, panoramic media pipeline or live availability service.

## Category and pricing boundary

A chart may carry category definitions and category references as descriptive metadata (for example, “Premium” or “Standard”). Actual prices are configured by the host purchase flow and are not authoritative in chart geometry. The buyer renderer may receive current price/category availability as a separate server response.

## Revision and migration policy

- Every saved draft is a new revision number; published revisions are append-only.
- Publishing copies the validated draft document into a new published revision.
- A future schema version requires a versioned migration function and fixtures from the previous version.
- Migration must be deterministic, preserve IDs and report every lossy conversion.
- Never overwrite an old published revision during migration.
- If a document version is newer than the installed plugin understands, reject it without rewriting it.
- The existing database schema version and chart document schema version are separate version tracks.

## Validation and resource limits (v1)

- UTF-8 JSON object, maximum encoded size 1 MiB.
- Maximum 20,000 geometry objects, with an 8 MiB serialized document limit.
- Maximum 100 floors, 1,000 zones, 2,000 sections.
- Unique, non-empty UUID IDs across floors, zones, sections and objects.
- Known object type, finite geometry values, non-negative width/height.
- All declared parent/child references must resolve to the correct object type.
- Reject invalid input before writing a revision. Preserve the last valid draft and all published revisions.

## Example: empty chart

\`\`\`json
{
  "schema_version": 1,
  "chart": {
    "title": "Main Hall",
    "unit": "px",
    "width": 1600,
    "height": 1000
  },
  "floors": [],
  "zones": [],
  "sections": [],
  "objects": [],
  "metadata": {}
}
\`\`\`

## Example: stable seat

\`\`\`json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "type": "seat",
  "geometry": { "x": 120, "y": 240, "width": 28, "height": 28, "rotation": 0 },
  "section_id": "550e8400-e29b-41d4-a716-446655440001",
  "row_id": "550e8400-e29b-41d4-a716-446655440002",
  "label": "A-01",
  "seat_number": "01",
  "category_id": "premium",
  "accessible": false
}
\`\`\`

The sample IDs illustrate the format only; production IDs must be generated by SeatCanvas or preserved from a validated import. This contract does not claim compatibility with SeatLayer exports until representative real export fixtures are supplied and tested.
