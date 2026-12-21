# SC-06: virtual-seat identity parity

## Contract

A virtual seat identity is derived only from the immutable canonical row UUID and its zero-based ordinal within that row. The version-1 name is:

`seatcanvas:virtual-seat:v1:<ordinal>`

The namespace input is the row UUID decoded to its 16 raw bytes. The implementation hashes those bytes followed by the UTF-8 name bytes with SHA-1, takes the first 16 digest bytes, then sets the UUID version-5 and RFC 4122 variant bits. PHP and JavaScript must produce byte-for-byte identical lowercase UUID strings.

## Fixed cross-language vectors

For row UUID `550e8400-e29b-51d4-a716-446655440002`:

| Ordinal | Expected virtual seat UUID |
| ---: | --- |
| 0 | `5816d3aa-2bf9-5249-9610-529458e53f1b` |
| 1 | `5d299b8a-cab2-50f9-872f-fc104ffab43e` |
| 2 | `dc757fbd-3955-5741-bd99-4f87610adf61` |

Both PHP and Node test suites assert the shared vectors. The JavaScript helper is a standalone UMD module so it can be tested in Node and loaded by a browser consumer later.

## Stability rules and open decisions

- Row labels, seat labels, category, geometry, spacing, rotation, curve and accessibility attributes do not participate in identity.
- Increasing or decreasing a row's seat count preserves IDs for all retained ordinals.
- Re-expanding a row recreates the same ID for a previously used ordinal. This prototype does not provide tombstones or distinguish a deleted-and-re-added seat from the original seat.
- Replacing a row UUID creates a new identity namespace.
- The helper rejects non-UUID row IDs, non-integer/negative ordinals and ordinals at or above 100,000.
- IDs are generated lazily; iteration does not require materializing a complete seat array.

## Deliberate non-integration

This change does not alter schema-v1, chart persistence, editor rendering, import commit behavior, buyer inventory, reservations or checkout. Do not use these virtual IDs as persisted or purchasable seat records until schema-v2/hybrid storage, tombstone/deletion semantics, inventory ownership and consumer integration are designed and reviewed.
