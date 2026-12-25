# SeatCanvas 3D Buyer UI — Implementation Specification

**Status:** First standalone buyer-view vertical slice implemented on `feature/sc-07-buyer-3d-experience`. Browser and WordPress runtime QA are still required.

## Reference source of truth

The buyer view follows the visual and interaction patterns in these repository examples:

| Reference | Observed design / interaction |
|---|---|
| [Screenshot 2026-12-19 060048.png](Screenshot%202026-12-19%20060048.png) | Dark floating 3D arena overview; tiered seating bowl with category-colored chairs; stage at the front; floating section names; Map/3D and Tickets controls; accessibility, reset, pan, zoom and fullscreen controls. |
| [Screenshot 2026-12-19 060132.png](Screenshot%202026-12-19%20060132.png) | Individual chair view; section/row/seat identification; ticket category legend and price area; selected-seat detail card with View from here, Cancel and Add seat; right-side selected-seat tray and checkout area. |
| [Screenshot 2026-12-19 060210.png](Screenshot%202026-12-19%20060210.png) | Eye-level view from a selected seat; stage and warm ceiling lights; Back to venue; seat location label; previous/next seat and look-around controls; persistent selected-seat/ticket sidebar. |

The detailed behavior contract remains [frontend-3d-buyer-ux-requirements.md](frontend-3d-buyer-ux-requirements.md). That document is the source for lazy loading, seat identity, touch gestures, accessibility, media fallback and performance targets.

The intended visual target is the same *type* of buyer experience shown in the supplied examples. SeatCanvas uses its own name, colors, components and code; it does not copy third-party logos or private artwork.

## Buyer flow

1. Load the public page in 2D first. The page reads only a published chart revision; Three.js and WebGL are not loaded until the buyer chooses 3D.
2. The venue overview shows category-colored sections, section labels, a floor/zone selector, accessibility filter and camera-fit control.
3. A buyer selects a seat. The detail card identifies section, row, seat and category. Adding the seat updates the selected-seat tray and the 2D/3D highlight together.
4. The buyer can request View from here. The camera moves to an eye-level procedural view; the buyer can look around and step to adjacent seats, or return to the venue.
5. If WebGL2 is unavailable or the 3D renderer fails, the buyer remains on the 2D map. The keyboard/screen-reader seat list exposes the same canonical seats.

## Data and trust boundaries

- The 2D and 3D views consume one published chart payload and one canonical seat ID per seat. The renderer must not use the row UUID + ordinal derived-key prototype as an inventory or ticket identity.
- The public REST endpoint is `GET /wp-json/seatcanvas/v1/public/charts/{chartId}`. It returns only the last published revision and a buyer-safe allow-list of chart fields. It does not expose the draft document or the editor's raw chart row.
- When an organizer saves an unpublished draft, the old published revision remains available to buyers. Archiving the chart removes it from the public buyer view.
- The buyer-safe projection exposes chart-defined category names and swatch colors, but strips chart base prices. Category defaults are classification/style metadata, not purchase-price authority. The chart also does not define live sold/held inventory. For that reason, this slice displays category labels/colors only, labels price as not configured, treats availability as not connected, and keeps checkout disabled. No seat is claimed to be held, sold or reserved.
- No booking-platform, payment or checkout integration is included. The plugin must remain fully standalone before any optional adapter work.

## Implemented in SC-07 first slice

| Area | Current implementation |
|---|---|
| WordPress buyer entry | `[seatcanvas_buyer chart="123"]` shortcode; public charts only. |
| Public data API | Published-revision-only REST route with sanitized chart/floor/zone/section/object/geometry projection and selected 3D/accessibility metadata. |
| Initial load | 2D Canvas renderer first; Three.js r188 module imported only after the buyer clicks 3D. Three.js modules and MIT license are stored locally in the plugin. |
| 2D map | Section outlines, category colors, screen-sized seat targets, pan/zoom, visible +/−/fit controls, floor/zone filters and selection highlights. |
| 3D scene | Built-in **Arena Bowl** template: dark floating plinth, elliptical outer fascia/rail rings and structural ribs, three nested concrete riser tiers beneath each section footprint, low section-perimeter guardrails with evenly spaced posts and automatic openings at chart-defined aisle intersections, chart-authored entrance portals with open concourse tunnel walls/roof/floor and a dark interior, chart-shaped raised section surfaces, chart-authored stage platforms with a framed LED-style screen, overhead lighting truss, support posts and emissive lamp fixtures, category-tinted 3D chair meshes using `InstancedMesh`, stage/shape primitives, section and row badges, lighting and warm overhead fixtures for seat-view mode. The chart may override the preset with the allow-listed `metadata.buyer3DTemplate` value; the public API exposes only supported preset IDs. The default is `arena-bowl`. |
| Camera | Mouse orbit with damped release inertia, shift/right-button pan, touch one-finger orbit, two-finger pinch zoom/twist/pitch, wheel zoom, reset, section/floor focus and eye-level view-from-seat. |
| Buyer HUD | Map/3D switch, floor/zone controls, editor-defined category name/color legend (without base prices), accessible-seat filter, seat detail card, View from here, cancel/add/remove seat, selected-seat sidebar and previous/next seat controls. |
| Accessibility | Native controls, an expandable searchable seat-button list, aria labels/status and visible focus styles. |
| Fallback | A failed WebGL initialization or lost WebGL context returns the buyer to 2D and reports the fallback. |
| Tests | Unit tests cover canonical IDs, hidden-seat filtering, accessible seat metadata, deterministic categories, section bounds, slope/tier/floor placement and IDs remaining stable. |

## Not yet implemented / not yet verified

The screenshot-level direction is in place, but this is not yet a finished exact visual replica or a bookable production seat picker.

- The arena model is procedural and chart-derived. The Arena Bowl preset now adds a floating plinth, elliptical outer rails/fascia, structural ribs, three nested concrete riser tiers beneath each section, low perimeter guardrails and open concourse tunnel set pieces for chart-authored entrance objects. Venue-specific rink/sport markings, crowd silhouettes, realistic seat assets and exact reference-camera compositions still need a dedicated fidelity phase.
- Current stage and generic shape meshes are basic primitives. More object-specific 3D geometry and editor-configurable material/appearance mappings remain.
- Current seat statuses are not live. Sold/held/blocked coloring and server-authoritative availability are pending an inventory service.
- Current prices are not authoritative or available in this chart contract. Ticket-price amounts, category-to-event-ticket mapping and cart/checkout are pending standalone pricing/inventory contracts; they must not be guessed in this UI.
- Private panorama ingestion, seat/row/section/floor/venue media fallback, authenticated Blob URLs, Save-Data handling and asset lifecycle are not implemented.
- Best-seat recommendations, URL state synchronization, analytics callbacks, SDK methods, Web Workers and measured 60k/30k-seat performance targets are not implemented.
- Browser visual tests, touch-device verification, real screen-reader tests and WordPress runtime activation/REST tests have not been run. The automated workflow is not a browser test.

## Engineering rules

- Keep canonical seat IDs unchanged when projecting into 2D, 3D, seat detail, selected tray or future inventory calls.
- Do not treat visual selection as a server hold. A future hold action must be confirmed by a server response and use an idempotent API.
- Keep all public routes buyer-safe and never expose draft or private fields.
- Do not load the 3D engine on initial page load.
- Keep selection and accessibility behavior equivalent in the 2D fallback.
- If an interaction is not operable from keyboard or assistive technology, provide an equivalent native DOM control/list action.
- Keep the renderer's seat geometry instanced; selecting a seat must update instance colors without rebuilding the full scene.
- Never silently change published seat identifiers during chart revisions. A later inventory-aware chart migration will need explicit conflict reporting.

## Next phases

1. **Browser and WordPress integration QA:** run the shortcode on a staging WordPress instance with real editor-created charts; test public/draft/archive access, responsive resizing, WebGL2 fallback, touch gestures, focus order, keyboard seat selection, screen readers and camera cleanup.
2. **Visual fidelity:** implement venue facade ribs, tier/riser shells, railings, stage/screen, tunnel/gate, floor labels and row/section badges; compare saved screenshots side by side with the three supplied buyer references. Add proper 3D assets only where licensing/provenance is clear.
3. **Media and seat viewpoint:** implement the required seat→row→section→floor→venue media lookup, secure media URLs and smooth 250–350ms adjacent-seat transitions.
4. **Standalone inventory and price contracts:** design server-side availability, holds, expiry, categories/ticket tiers, price sources and audit/idempotency before enabling sold states or checkout.
5. **Performance/accessibility acceptance:** benchmark real charts on target desktop/mobile devices; verify 2D/3D parity, crowd caps, WebGL2 and screen-reader usability before marking the buyer experience complete.

## Acceptance checklist

- [ ] Venue overview composition compared visually against the 060048 reference.
- [ ] Individual seat detail and selected-seat tray compared against the 060132 reference.
- [ ] Eye-level look-around compared against the 060210 reference.
- [x] One canonical seat selection model shared by 2D and 3D.
- [x] Published-only public API and public shortcode.
- [x] Lazy-loaded local Three.js module and 2D error fallback.
- [x] Initial unit coverage for buyer data transforms.
- [ ] WordPress staging smoke test and REST permission/privacy QA.
- [ ] Desktop browser mouse, mobile touch and orientation-change QA.
- [ ] Keyboard and NVDA/VoiceOver screen-reader QA.
- [ ] WebGL2-disabled / context-lost fallback QA.
- [ ] Large-chart performance and memory benchmarks.
- [ ] Authoritative inventory, hold and pricing integration (standalone service first).
- [ ] Independent QA review before production use.


## SC-19 buyer interaction correction

- Added screen-space 2D seat targets and a larger hit radius for pointer selection.
- Added visible 2D zoom-in, zoom-out and fit controls; fullscreen remains available on mobile.
- Prioritized 3D instanced-seat ray hits over section surfaces, preventing a floor slab from swallowing seat clicks.
- Changed one-finger 3D drag to orbit in the overview; two-finger gestures continue to provide zoom/twist/pitch.
- Expanded the browser acceptance fixture to include real row/seat objects and verify that a buyer can inspect a seat and add it to the selected-seat tray.
- Added the built-in Arena Bowl 3D template preset, with an elliptical outer fascia and structural ribs, while preserving canonical chart seat IDs.


### Aisle stair geometry

Arena Bowl aisle objects now render a sequence of shallow, individually rotated tread blocks across the chart-authored aisle footprint. The tread count scales with aisle depth and is clamped to keep both short and long aisles readable. The original aisle surface and its edge remain in place as the base path; canonical editor geometry and seat coordinates are not modified.


### Aisle-aware section guardrails

Arena Bowl section-perimeter rails are now emitted as separate boundary runs. The renderer checks chart-authored aisle rectangles (including their rotation and section/floor/zone association) against sampled section-boundary points and omits rail segments and posts inside the aisle opening. This is presentation-only: it does not resize aisle objects, move seats or alter editor geometry. Irregular intersections and venue-specific safety clearances still require visual review against representative charts.


### Stage screen and lighting truss

Chart-authored stage objects now render as a small stage assembly rather than a single box: a raised platform with front fascia, framed display surface, overhead cross-truss, side supports and emissive lamp fixtures. All stage parts are grouped in local coordinates and inherit the stage object's editor-authored rotation and floor/zone visibility. The screen is a procedural display surface, not a live video feed or venue-specific artwork; no seat or stage chart geometry is changed.


### Eye-level buyer camera composition

The view-from-seat camera starts at seated eye height with a small forward offset to clear the selected chair back and armrests. It aims at the chart-authored focal point in full 3D, so upper tiers look down toward the pitch, court or stage area. Chair facing and camera direction use the same world-space focal vector. If the chart has no focal point, the camera aims at the nearest chart-authored stage; without either target, it follows the seat's forward direction. The transition remains eased, and buyers can still look around after arrival. Venue-specific sightline validation remains necessary.


The Arena Bowl stage also includes paired side-mounted line-array speaker towers. Each tower scales within bounded dimensions based on the chart-authored stage footprint and uses simple front-facing driver details. These are procedural visual elements, not acoustics simulation or venue-specific speaker placement.


### Eye-level camera touch gestures

Seat-view camera controls now share one eye-height and look-distance state across mouse/touch interactions. A one-finger drag (or mouse drag) pans the buyer's gaze around the selected seat. Two-finger pinch adjusts the look distance, vertical midpoint movement adjusts pitch, and finger twist adjusts yaw. Pinch zoom is clamped to a bounded range to avoid an unusable near/far view. The orbit overview retains its existing two-finger zoom, pitch and twist behavior. Returning to the venue overview resets the seat-view look distance. These controls are client-side camera behavior only and do not affect seat selection or chart geometry.


Eye-level seat view also supports the visible 3D zoom buttons and mouse-wheel zoom. These controls adjust the same bounded look-distance used by touch pinch, so buyers can zoom with a mouse, trackpad, touch screen, or the on-screen controls. Pointer cancellation rebases a remaining active touch to avoid a camera jump. Browser acceptance now exercises the seat-view entry, visible gesture guidance, zoom buttons, and return-to-overview path when WebGL is available.


### Keyboard-accessible 3D camera controls

The 3D buyer canvas is keyboard-focusable and announces its camera controls. While it has focus, Left/Right arrows rotate the view horizontally, Up/Down arrows adjust the camera pitch, plus/minus zoom, Home returns to the venue overview, and Escape exits an eye-level seat view. The controls use the same bounded camera state as pointer, wheel, and on-screen zoom interactions. The 2D map and accessible seat list remain available as alternative ways to explore and select seats.


### Smooth adjacent-seat camera navigation

When a buyer is already in the eye-level seat view and moves to the previous or next seat, the camera now transitions from the current eye position to the new seat over a shorter eased movement. The buyer's current yaw, pitch and look distance are preserved, rather than recalculating a default stage-facing direction at every seat. Entering seat view from the overview still uses the seat's authored forward direction with the existing stage-framing bias. This is camera presentation only; it does not change seat selection, canonical IDs or availability. Browser acceptance checks that adjacent-seat navigation keeps the eye-level view active.
