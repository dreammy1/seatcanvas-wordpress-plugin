# SC-06: cross-language virtual-seat key prototype

## Purpose and critical limitation

This prototype proves that PHP and JavaScript can derive the same deterministic key for a virtual seat from a canonical row UUID and zero-based ordinal. It does **not** implement SeatCanvas's canonical seat-identity contract and must not be used as a persisted seat ID, inventory key, reservation key or ticket identifier.

The canonical chart schema requires a seat's assigned ID to survive row movement, rotation, renumbering, resizing and restyling. It also requires a deliberate delete followed by a new seat creation to receive a new ID. A pure row-UUID-plus-ordinal derivation cannot satisfy the latter rule: reducing a row and later increasing its count recreates the same derived key for the reused ordinal.

## Derived-key algorithm

The version-1 name is `seatcanvas:virtual-seat:v1:<ordinal>`. The namespace input is the canonical row UUID decoded to its 16 raw bytes. Hash those bytes followed by the UTF-8 name bytes with SHA-1, take the first 16 digest bytes, then set the UUID version-5 and RFC 4122 variant bits. PHP and JavaScript must produce byte-for-byte identical lowercase values.

## Fixed cross-language vectors

For row UUID `550e8400-e29b-51d4-a716-446655440002`:

| Ordinal | Expected derived key |
| ---: | --- |
| 0 | `5816d3aa-2bf9-5249-9610-529458e53f1b` |
| 1 | `5d299b8a-cab2-50f9-872f-fc104ffab43e` |
| 2 | `dc757fbd-3955-5741-bd99-4f87610adf61` |

Both PHP and Node test suites assert these vectors. The JavaScript helper is a standalone UMD module. The PHP and JavaScript iterators expose the generated value as `key`, not `id`, to discourage treating it as canonical identity.

## Derived-key behavior

- Row labels, seat labels, category, geometry, spacing, rotation, curve and accessibility attributes do not participate in the derived key.
- Count changes preserve the derived keys of retained ordinals.
- Re-expanding a row recreates the same key for a previously used ordinal. This is explicitly **not** the canonical delete/recreate behavior.
- Replacing the row UUID creates a different key namespace.
- The helper rejects non-UUID row IDs, non-integer/negative ordinals and ordinals at or above 100,000.
- Iteration is lazy; it does not materialize the entire row as an array.

## Required design before production identity

A future schema-v2/hybrid storage design must assign and persist canonical UUIDs for each seat (or persist an ordinal-to-UUID allocation ledger with tombstones). It must define deletion, undo, import re-run, row split/merge, row copy and ordinal reuse semantics. Runtime inventory must key against those persisted canonical IDs. This prototype may be used only as a reproducible derivation aid or test oracle until that design is approved.

## Deliberate non-integration

This change does not alter schema-v1, chart persistence, editor rendering, import commit behavior, buyer inventory, reservations or checkout. No booking-provider or LatePoint integration is included.
