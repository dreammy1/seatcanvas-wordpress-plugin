# Venue JSON conversion

In the editor choose New chart, expand the JSON import area, and select or paste
a version 1 SeatLayer-style export. Assign a floor name to every source zone.
For exports without zones, assign the synthetic Venue zone to a floor.
Preview the conversion, review the omitted fields, and create a new draft.
Publishing remains a separate action.

The converter supports sections, straight rows, explicit seats, round tables,
standing areas, polygon/rectangle shapes and text. Curved rows require consent
to a sine-arc approximation. Embedded decoration images require explicit
omission because arbitrary SVG data is not imported as trusted media.
Source prices, theme settings and unsupported fields are reported. Source IDs
and a checksum are stored as provenance; repeated imports create new charts
with new IDs. Updating an existing chart from a source export is future work.

The source limit is 8 MiB and the canonical chart limit is 20,000 objects
and 8 MiB. The converter rejects ambiguous row or table section assignment
and unsupported object types. It never truncates seats. Browser and WordPress
performance for large charts still require measurement.

## Scale benchmark

Run `php tests/benchmark-venue-import.php path/to/venue.json` with local
exports. The CLI shim validates conversion, seat counts, IDs and positive
canvas bounds. It supplies explicit floor mappings and consent for approximate
curves and omitted decoration; it does not test WordPress persistence or UI.
