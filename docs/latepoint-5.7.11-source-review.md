# LatePoint 5.7.11 source review

The supplied archive contains core 5.7.11 with Events in core. The Pro package
is separate. No provider files are distributed with SeatCanvas.

## Verified interfaces

| Interface | Source finding |
|---|---|
| Admin menu | `latepoint_side_menu` receives the menu array and role. Entries use `id`, `label`, `icon`, `link` and optional `children`. |
| Service and event forms | Form after actions receive the respective model. Sticky section filters accept entries with `href` and `label`. |
| Step registration | `latepoint_get_step_codes_with_rules` filters the rules array. Nested sibling ordering uses the bare sibling name. |
| Step processing | `latepoint_process_step` receives code, booking and params on forward navigation. Action return values are ignored. Validation errors must terminate with the expected JSON response. Previous and specific navigation do not run this action. |
| Step rendering | `latepoint_load_step` receives code, format and params. The core renderer runs at priority 10. A custom renderer must handle its own code earlier and return the standard step response. |
| Booking creation | The order intent conversion path fires `latepoint_booking_created` before the order intent converted action. Booking creation alone does not establish payment status. |
| Event registration | The Events helper creates a registration with order and order item IDs, then fires `latepoint_event_registration_created`. Cancellation can follow order cancellation. |

## Remaining implementation

The settings toggle currently enables administration only. Link drafts remain
inactive. Implement server owned hold correlation across wizard requests and
order items, then connect step rendering, quantity and price validation,
checkout outcomes, cancellation and rescheduling. Test direct navigation and
back navigation, multiple tabs, retries and concurrent holds before enabling
links. Source review alone does not establish runtime compatibility.
