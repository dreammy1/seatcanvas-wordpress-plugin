# SeatCanvas core product development roadmap

## Scope and ownership

SeatCanvas owns the venue designer, chart library, buyer experience, inventory,
reservations, seat prices and optional booking adapters. The existing commercial
platform owns multi-tenant accounts, subscriptions, licenses, metering, billing,
invoices and the customer console. Those systems are outside this roadmap.

SeatCanvas can run as a standalone WordPress product. If the commercial platform
needs to connect later, define a narrow interface for project identity,
entitlement checks and confirmed usage notifications with that platform's owner.
The existing platform decides what is billable. SeatCanvas supplies reliable
inventory events and references when agreed.

## Product boundaries

| Component | SeatCanvas responsibility |
|---|---|
| Venue designer | Editable 2D geometry and 3D settings, floors, zones, sections, rows, seats, tables and general admission areas |
| Template library | Original reusable blocks and complete venues, category browsing, preview, apply, import and export |
| Chart storage | Stable IDs, draft revisions, validation, immutable published revisions and revision history |
| Buyer experience | Responsive 2D and 3D selection, seat details, view from seat, accessible alternatives and selection summary |
| Inventory | Availability, occurrence scopes, atomic holds, expiry, confirmation, release, cancellation and blocks |
| Pricing | Category price rules, currency, integer amounts, price snapshots and buyer summaries |
| Administration | Seat blocks, reassignment, rescheduling, audit history and reconciliation |
| Integrations | Optional adapters for LatePoint, Booknetic, Amelia, CredoQ and additional booking platforms |

Keep one authoritative inventory writer for each occurrence. A standalone
WordPress installation can own its ledger. Any future remote deployment must
explicitly choose its inventory authority and define migration and recovery.
Booking adapters translate external IDs and events into SeatCanvas operations.

## Current starting point

The current development branch contains chart editing, published revisions,
buyer views, import conversion, reservation and pricing services, LatePoint
administration setup, occurrence blocks and seat suggestions. The LatePoint
booking step and complete lifecycle remain unfinished. Database concurrency,
full WordPress acceptance and live booking tests remain open. The precise
completion of each editor and buyer feature must be checked against the linked
specifications and observed behavior.

## Delivery milestones

| Milestone | Deliverables | Exit criteria |
|---|---|---|
| 1. Chart foundation | Versioned schema, stable seat IDs, validation, draft and publish, revision history and permissions | Reopening and publishing preserves identity; invalid references and unauthorized edits are rejected |
| 2. Designer | Floor and section tools, curved and straight rows, numbering, bulk edits, snapping, groups, undo and redo, tables, booths, standing areas and 3D elevation controls | Editor specification passes desktop, touch and keyboard acceptance; seat changes show impact on existing inventory |
| 3. Library and import | Original templates by category, editable insertion, template import and export, venue JSON preview, explicit conversion losses | Imported and inserted objects remain editable with unique IDs; unsupported data is reported before import |
| 4. Buyer experience | 2D navigation, 3D venue, realistic seat rendering, seat card, view from seat, filters, selection dock and responsive states | Buyer specification passes keyboard, screen reader, touch and WebGL fallback checks; camera targets the focal area from the selected seat |
| 5. Inventory and pricing | Occurrence scoped availability, atomic holds, expiry, price snapshots, confirmation, release, cancellation, blocks and best available seats | Concurrent requests cannot confirm the same seat; retries are idempotent; overlapping service slots and event dates behave correctly |
| 6. Admin lifecycle | Booking seat panel, reassignment, reschedule, audit and recovery for uncertain outcomes | Replacement inventory is acquired safely, failed moves preserve original seats, and every change is traceable |
| 7. LatePoint adapter | Link services and events, mandatory seat step, hold countdown, quantity and price synchronization, order correlation and lifecycle handling | Real 5.7.11 service and event flows pass booking, payment, cancellation, retry and reschedule tests |
| 8. Additional adapters | Booknetic, Amelia, CredoQ and other providers in demand order | Each adapter has its own version matrix, contract tests, lifecycle tests and disable behavior |
| 9. Release and scale | Installable packages, upgrade tests, performance profiling, security and accessibility review | Documented acceptance matrix passes; publish measured operating limits and recovery procedures |

Milestones can overlap after shared contracts stabilize. The existing LatePoint
work can proceed alongside editor and buyer acceptance. Estimate each milestone
after reviewing its remaining issues and available test environments.

## Shared contracts

### Charts and geometry

- Preserve seat IDs across edits and publish immutable revisions. Validate
  references between floors, zones, sections, rows and seats.
- Use one canonical geometry and elevation model for editor, 2D and 3D views.
  Store focal points, row order, curves, slopes and seat orientation explicitly.
- Preview seat count and identity changes before applying bulk operations.
  Prevent changes that would invalidate confirmed inventory.
- Import external files as untrusted data. Validate size and structure, show
  mapping and loss reports, and create editable drafts with provenance.

### Inventory and pricing

- Define service occurrences by UTC intervals with an explicit display time zone.
  Define event occurrences by stable event identity and local date where needed.
- Acquire all requested seats atomically. Validate ownership, expiration and
  occurrence on every confirmation. Use idempotency keys for retries.
- Snapshot integer minor unit prices and currency at hold time. Define category
  inheritance, missing prices and host tax or discount responsibilities.
- Keep holds, confirmed bookings, blocks and changes auditable. Expiry must be
  enforced during reads and writes even when cleanup jobs are delayed.
- Select contiguous seats using authored row order and availability. Recheck
  suggestions when acquiring a hold. Model general admission capacity and table
  sales explicitly before enabling those booking modes.
- Reassignment must preserve the original booking if replacement acquisition
  fails. Define compensation for external booking updates and delayed payments.

### Buyer experience

- Keep 2D selection and an accessible list available when 3D cannot run.
- Show seat, row, section, category, price and availability in the seat card.
- Position the view from seat camera at the seat eye level, facing the focal
  area. Handle obstructing geometry honestly and provide look and reset controls.
- Support responsive layouts, touch, keyboard, focus restoration, reduced motion
  and screen reader announcements. Test physical devices and assistive tools.

### Adapter contract

Each adapter resolves an external target and occurrence, obtains a scoped hold,
validates it before checkout, applies quantities and prices, and correlates the
confirmed booking with its external reference. Handle cancellation, failure,
rescheduling and reconciliation. Keep provider hooks in the adapter. Disabling
an adapter must preserve existing records and provide a recovery path for active
bookings. Verify provider versions and lifecycle behavior in staging.

## Acceptance and performance

- Test simultaneous holds, partial failures, expiry, duplicate requests,
  out of order callbacks and failed reassignment against a real database.
- Test 10,000, 50,000 and 200,000 seat datasets with documented hardware,
  geometry, network and browser settings. Measure loading, memory, frame time,
  selection latency, API latency and lock contention. The largest size is a
  target until measured and supported by evidence.
- Run editor and buyer acceptance on desktop and mobile, including keyboard,
  screen reader and WebGL fallback tests. Target WCAG 2.2 AA for applicable flows.
- Verify clean installs, upgrades, permissions, import limits, export and
  backup recovery. Keep public responses free of private editor data.

## Immediate backlog

1. Complete the LatePoint mandatory booking step and lifecycle correlation.
2. Run real WordPress and InnoDB tests for holds, blocks and concurrent sales.
3. Finish admin reassignment and rescheduling with audit and recovery.
4. Close remaining editor, import and buyer acceptance gaps against the specs.
5. Run the large chart benchmark and document limits.
6. Add the next booking adapter after the shared contract is stable.

## Detailed specifications

- [Editor designer panel](editor-designer-panel-plan.md)
- [Frontend 2D and 3D buyer experience](frontend-3d-buyer-ux-plan.md)
- [LatePoint integration contract](latepoint-integration.md)
- [Venue conversion](import/venue-conversion.md)
- [Current coding task](NEXT_CODING_TASK.md)
