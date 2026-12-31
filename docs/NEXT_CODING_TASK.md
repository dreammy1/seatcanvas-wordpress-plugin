# Next coding task: Runtime-version LatePoint lifecycle verification

The owner has selected LatePoint as the first integration target. The standalone
editor and buyer preview remain usable with the integration setup disabled.
See [the integration contract](latepoint-integration.md) and
[venue import](import/venue-conversion.md).

## Current branch

The reservation ledger, independent price configuration, link drafts, settings
switch, venue conversion and CLI scale benchmark are implemented. The switch
enables setup and navigation only. No LatePoint booking step is active yet.

## Next work

1. LatePoint active detection is version-independent. The owner supplied
   LatePoint 5.7.11 core with Events as a research reference. Verify public
   service and optional event model interfaces against an installed runtime.
   Source findings are recorded in
   [the source review](latepoint-5.7.11-source-review.md).
2. Verify AJAX field persistence and the payment and order lifecycle in an
   isolated WordPress installation using the authorized package.
3. Implement the service and event step with runtime interface checks, server side session
   ownership, availability endpoint, hold validation on every subsequent step,
   and attendee/ticket quantity synchronization. Fail closed on a linked target.
4. Verify durable correlation through order intent, booking and registration.
   Confirm only at the verified provider outcome; handle cancellation, expiry,
   failed payment, reschedule and oversold reconciliation.
5. Run concurrent hold tests on InnoDB and the service/event matrix, including
   time zones, back navigation, duplicate callbacks and unsupported versions.
6. Complete pricing presentation and tier mapping against LatePoint's native
   price calculation. Do not enable link drafts for live booking until verified.
7. Verify venue import in WordPress and the editor with the large fixtures.
   Validate the source curve formula against source coordinates before removing
   the approximation consent. Add safe media ingestion and repeat-import updates.

## Delivery

Use a task branch and draft PR. The current feature work depends on draft PR
#25, which is itself stacked on #24. Review and merge dependencies in order,
or prepare a separately reviewed consolidated PR to main. Do not merge or
deploy to production without explicit approval.
