# LatePoint integration contract

## Status

SeatCanvas owns charts, links, reservation records and price configuration.
LatePoint is the first adapter target. The Settings → Integrations switch
enables the LatePoint admin menu and link setup. Saved links are **drafts**:
the booking step, payment correlation and automatic confirmation are not active.
The supplied 5.7.11 core and Events source has been reviewed. See
[the source review](latepoint-5.7.11-source-review.md). Runtime lifecycle tests
and adapter implementation remain necessary before activation.
Disabling setup hides its LatePoint menu and form links; it does not delete data.

## Reservation contract

- A link pins one published chart revision to one service or event. Link
  changes are rejected while confirmed or unexpired held reservations exist.
- A service occurrence uses a half-open UTC interval. Overlapping intervals
  for the same service link conflict, even when their start times differ.
  An event occurrence uses the event's local calendar date. The adapter must
  resolve these values from the provider, never from untrusted browser fields.
- One explicit canonical seat is one unit. A hold locks the binding row in an
  InnoDB transaction, checks all requested seats, and writes all units or none.
  Held units stop blocking at expiry; confirmed units block until cancellation.
- The adapter supplies a high entropy session owner and idempotency key.
  Tokens are derived with the WordPress auth salt and only their hashes are
  stored. A retry with the same owner, key and payload returns the same hold.
  An expired or changed request key cannot be reused.
- Prices are administrator configured integer minor units per category, with
  an optional explicit default. The hold snapshots each price and currency.
  Chart category prices are not exposed as authoritative public prices.
- Administrative seat blocks use the same occurrence overlap rules as holds.
  Blocks cannot replace an existing hold or confirmed reservation. Remove
  blocks before changing or deleting the link.
- Best available suggestions use contiguous seats in authored row order and
  exclude blocked and reserved seats. A suggestion must be submitted to `hold`
  to acquire inventory because availability can change.
- Revalidate the hold against the server resolved occurrence before continuing.
  Only a verified provider outcome may call confirm. A booking-created hook
  alone is not proof of payment. Cancellation requires a verified reference.

## Runtime detection and adapter gate

SeatCanvas detects whether LatePoint is active through its bootstrap version
constant and whether the public service model is loaded. It does not require a
specific LatePoint version. The Events model is checked separately when event
targets are requested. Only active services or published events appear in link
setup.

The supplied LatePoint 5.7.11 source remains the initial reference for hook
research. It does not define a supported-version ceiling. Unknown or changed
public interfaces must fail closed with an empty target list. Booking lifecycle
hooks still require verification against the installed runtime before linked
charts can enforce seat selection.

## Booking lifecycle gate

Register the custom step after datepicker for services and after event tickets
for events. Verify the actual step rule keys, JSON render contract, booking
object and event context in core. Bind the hold to a server-side booking or
order intent context, including multiple tabs and retries. Set total_attendees
or event quantity from validated units. Verify event capacity filters and
ticket type mappings before applying any price adjustment.

Test order intent conversion, paid and pay-later outcomes, cancellation,
refunds, reschedule, failed payments, duplicate callbacks and oversold events.
Keep provider references in SeatCanvas storage and avoid writing provider
tables. Record unresolved outcomes for reconciliation rather than releasing
or confirming seats on an ambiguous event.

The local latepoint-seat-charts.zip is a separate reference add-on. The owner
supplied the core package for source review. Provider code is not included in
SeatCanvas. Runtime compatibility requires testing with the installed core.
