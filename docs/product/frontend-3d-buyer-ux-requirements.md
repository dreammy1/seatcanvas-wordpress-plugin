# Frontend 3D Buyer Experience — source requirements

**Source:** User-uploaded “SeatLayer Deep Audit and Twin Development Plans for Editor Studio and Frontend 3D Buyer Experience” PDF, Development Plan 2. This is a later SeatCanvas phase; SC-04 does not implement buyer selection or 3D.

## Core principle
Buyer map and 3D renderer consume the same canonical chart JSON and stable IDs. Initial page load is 2D only; WebGL2 code, workers and geometry are lazy-loaded only after the buyer chooses 3D.

## 3D scene
- Dark slate tabletop-like studio background and floating rounded arena exterior with facade ribbons/ribs.
- Interior rink with red/blue markings and overhead warm recessed ceiling lights in view-from-here mode.
- Stepped concrete seating bowl, rails, category-tinted individual seat meshes; sold seats muted charcoal.
- Crowd silhouettes instanced and capped at 6,000 desktop / 2,000 mobile, with 6m sightline clearance.
- Accessible/companion/limited-view/premium icons; selected seat spotlight halo and floating seat-label pill.
- Projected gate/tunnel, level, rink, section and row badges.

## Persistent buyer HUD states
1. 3D overview: venue header, Map|3D switch, projected gate/level labels, Zones, Fit, accessibility filter, Find best seats and empty-selection dock.
2. Seat selection: selected-seat spotlight and H-9 pin; section/row/seat card; category/price bar; View from here; Cancel/Add seat; synchronized ticket/cart dock.
3. View from here: back-to-venue control, seat location label, previous/next seat, look-around, wheelchair filter and live cart dock. Clearly label procedural 3D as a live view, not a real photograph.

## Touch and camera
- Default map navigation: one-finger pan, pinch zoom around midpoint, two-finger twist only above 10°, two-finger vertical pitch.
- Classic mode: rotate at overview, pan when zoomed.
- Clamp camera target inside venue bounds; damp distance; clamp pitch above ground; keep pointer gestures within WebGL canvas.
- Two-tap mobile seat selection: first tap zooms section until seats are about 28px tall if below 20px; second selects exact seat. Desktop click selects immediately and does not move camera.
- Large venue fly-to sequence: section → row → seat.
- View-from-here: eye height about 1.15m, aim at focal point, 360° yaw, ±60° pitch, adjacent-seat stepping with smooth 250–350ms transitions.

## Panorama fallback and security
Resolve media in order: exact seat, row, section, floor, venue, then procedural live 3D. Load previewUrl first, progressively replace with viewFromSeatUrl; keep preview on Save-Data/low-memory. Private media via authenticated in-memory Blob URLs; revoke on destroy; never expose auth tokens in URLs, CSS or logs.

## SDK and analytics contract
Options: enable3D, seatView, max3DSeats, enable3DCrowd, touchNavigation3D ('map'|'classic'), colorblindSafe, onBuyerViewChange, onAnalytics. Methods: getBuyerView, setBuyerView, getFloors, setFloor, bestAvailable, holdSelection, destroy. URL state sync via history.replaceState; analytics events use 3d_* prefix.

## Performance and fallback
- Target 60,000 desktop / 30,000 mobile 3D seats; 2D remains available at higher counts.
- 2D benchmark reference: 200,000 seats; vendor-published figures are targets, not independently verified SeatCanvas results.
- Geometry in worker where possible; instanced meshes; accelerated picking; no geometry rebuild for simple seat selection.
- Crowd limits above; WebGL2 unavailable means seamless 2D fallback and accessible keyboard/screen-reader behavior.

## Roadmap
1. Lazy WebGL2 loader and procedural venue builder.
2. Camera/gesture controller and picking.
3. Projected badges and buyer HUD.
4. Live view-from-here and panorama hierarchy.
5. Accessibility, analytics, device fallback and performance QA.
