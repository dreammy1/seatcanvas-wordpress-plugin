# SeatCanvas administration design

All SeatCanvas administration pages use a consistent visual language with the
editor retaining its dedicated workspace. Shared pages use a light surface,
clear heading hierarchy, restrained color, rounded panels and visible focus
states. WordPress navigation and other plugins retain their own styles.

| Screen | Wide layout | Narrow layout |
|---|---|---|
| Charts | Create a draft, open the editor, browse the chart table | Form and chart rows stack with visible field labels |
| Settings | Settings grouped in panels | Labels and inputs stack, controls remain reachable |
| Reservations | Confirmed bookings, actions and recent changes | Forms stack and text wraps |
| LatePoint links | Link setup, saved links and seat blocks | Inputs and actions fit the available width |
| Editor | Canvas, tools and inspector workspace | Responsive toolbar, panel controls and dialogs |

The shared styles are scoped to SeatCanvas pages. Review desktop, tablet,
phone and short landscape layouts at 320, 375, 768, 1024 and 1440 CSS pixels.
Check keyboard focus, zoom, touch targets, long titles, translated strings,
reduced motion and modal scrolling in the actual WordPress admin. The static
Chromium smoke test checks page overflow in representative markup. It does not
establish full WordPress, physical device or screen reader acceptance.
