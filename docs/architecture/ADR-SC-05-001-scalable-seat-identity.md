# ADR-SC-05-001 — Scalable seat identity and row-run storage

- Status: Proposed; implementation blocked on product/schema review.
- Date: 2026-12-22.
- Scope: standalone SeatCanvas chart schema, editor, REST and buyer-facing renderer.

## Context

The current canonical chart schema stores each selectable seat as an object. Rows link to those objects through `seat_ids`. PHP validation caps the `objects` collection at 10,000 records and the serialized chart at 1 MiB; the editor independently enforces the same 10,000-object cap.

The Hockey Arena fixture has 11,948 seats described by 510 rows, plus 45 sections and 37 shapes. A lossless one-object-per-seat conversion therefore requires at least 12,540 object records (11,948 seats + 510 rows + 45 sections + 37 shapes), before other objects or extensions. The current row renderer, selection, validation, accessibility overrides and buyer-facing contract all assume individual seat records in important paths.

Raising only the PHP and JavaScript limits is not a complete scale solution: it leaves editor memory, rendering cost, REST payload size, history snapshots, validation complexity and buyer selection latency unmeasured.

## Options

### A. Raise limits and retain individual seat records

Advantages:
- Smallest schema and renderer change.
- Existing seat IDs and row links remain straightforward.

Risks:
- Large serialized documents and repeated history snapshots.
- Full-document validation and rendering may become slow.
- A hard-coded larger limit does not establish a tested product capacity.

Decision: do not adopt without representative performance benchmarks and pagination/virtualization strategy.

### B. Store a row as a compact seat run, materialize seat records on demand

A row-run record contains stable row identity and geometry parameters (origin, rotation, curve, spacing, seat count, numbering seed), plus stable per-seat identity derivation and sparse per-seat overrides. Buyer and editor APIs expose seat-level virtual records for selection, accessibility and availability, while chart storage retains the compact run.

Advantages:
- Storage grows with rows and sparse overrides rather than every seat.
- Natural fit for the fixture's existing source format.
- Can preserve stable seat identity if the identity algorithm is versioned and immutable.

Risks:
- Requires a versioned identity derivation contract.
- Every editor/buyer path must understand virtual seat references.
- Availability, reservations and inventory updates need stable, independently addressable seat keys.
- Bulk seat overrides and geometry edits require careful migration semantics.

Decision: preferred direction for investigation, not yet approved for canonical schema v1.

### C. Hybrid storage with explicit seat records only for customized seats

A row run defines the base seat sequence. Individual seat records or sparse override records exist only when a seat needs custom geometry, category, accessibility, label or other per-seat state.

Advantages:
- Compact common case and explicit exceptional seats.
- Supports seat-specific customization without expanding every seat.

Risks:
- Requires deterministic precedence between run defaults and overrides.
- Duplicate identity and override orphaning must be validated.
- More complex buyer query and editor serialization.

Decision: preferred candidate to prototype together with option B.

## Proposed identity contract to prototype

1. Every imported row receives a stable canonical UUID and retains its namespaced source ID in import metadata.
2. Every virtual seat key is derived from the immutable row UUID plus a stable seat ordinal using a documented, versioned deterministic algorithm. Do not derive identity from current seat label, category, position or geometry.
3. Seat ordinal remains stable when labels, category, accessibility, position, spacing or row curve change.
4. Changing seat count may append or retire ordinals; it must never renumber surviving seats.
5. Sparse override records reference the stable virtual seat key and are validated against the row's current seat count.
6. Availability and reservation records reference stable virtual seat keys, not array indexes or rendered coordinates.
7. Import repeat runs preserve row UUIDs and seat keys through a persisted source-ID map; changed source IDs require explicit reconciliation.

## Required prototype and acceptance gates

- Build a schema-v2 proposal or plugin extension prototype; do not silently change schema v1 semantics.
- Prove identity stability across label, geometry, category and accessibility edits.
- Prove that shrinking/expanding seat count does not reassign existing identities.
- Implement parity tests: virtual seats and expanded seat records must produce equivalent labels, positions, rotation/curve placement, categories and accessibility.
- Exercise buyer selection, deselection, keyboard navigation, availability lookup and accessibility announcements for virtual seats.
- Benchmark representative charts at 1k, 5k, 12k and 25k seats on editor load, pan/zoom, hit testing, validation, autosave payload, undo/redo memory and buyer selection latency.
- Establish measured budgets before changing limits or default capacities.
- Add migration/rollback and export round-trip tests before enabling import commit.
- Keep import preview read-only until all gates pass.

## Non-goals

- No automatic floor inference.
- No category price becoming checkout authority.
- No truncation or lossy conversion.
- No LatePoint or other booking-provider integration in this phase.
- No live WordPress deployment as part of this development task.


## Prototype result — 2026-12-22

A PHP-only identity prototype now exists in `includes/class-seatcanvas-seat-run.php`:

- `Seat_Run::seat_id(row_uuid, ordinal)` derives a UUIDv5 from the immutable row UUID and zero-based ordinal, with an explicit identity namespace/version string.
- `Seat_Run::virtual_seats(row_run)` yields one seat reference at a time rather than allocating an expanded array.
- The prototype rejects invalid row UUIDs, non-integer/negative ordinals and row counts outside 1–100,000.
- PHPUnit cases cover deterministic IDs, UUID validity, independence from label/geometry/category edits, row count append/reduction behavior, row separation and invalid input.

**Important boundary:** this is an isolated algorithm prototype, not a schema-v2 implementation. The editor, REST chart validator, buyer renderer, inventory/availability services and persistence still use schema-v1 individual seat objects. The preview endpoint remains read-only and the 12,540-object Hockey Arena fixture is still blocked. No existing limits have been raised.

The deterministic UUIDv5 key is a candidate identity contract only. Before adoption, review collision/namespace policy, deletion/re-add semantics, import source-ID mapping, sparse override persistence, and cross-language parity (PHP and JavaScript must produce identical keys). Add fixed test vectors in both languages before any consumer depends on the keys. Benchmark actual chart payload, rendering, hit testing, validation, history and buyer interaction before enabling large imports.

Current verification is limited to the repository's CI syntax/test workflow once it runs. The configured PHPUnit suite still requires a WordPress test environment and has not been executed locally.
