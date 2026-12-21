# SeatCanvas Frontend 2D/3D Buyer Experience — Product Specification

**Authority:** User-supplied *Development Plans for Editor Studio and Frontend 3D Seat Selection* (17-page PDF attachment; the upload was PDF, not DOCX). This document carries forward the requested buyer experience. Implement original SeatCanvas UI and interaction design; do not copy SeatLayer source, branding, artwork or proprietary assets.

## 1. Product goal
Build a responsive, accessible buyer-facing venue and seat-selection experience. The buyer can understand venue geography, browse floors/zones/sections, inspect seats, compare categories and select available inventory. The 2D experience is complete and remains usable when WebGL is missing, blocked, slow or disabled. 3D is progressive enhancement, never a hard dependency.

A single published chart revision and stable seat IDs power 2D and 3D. Buyer responses expose only published, buyer-safe fields—never private editor notes, reference-plan assets, admin metadata, customer data, hold secrets or unpublished drafts.

## 2. Responsive buyer workspace
- Desktop: venue canvas as the primary area, compact navigation/legend/filter controls, contextual seat detail panel and persistent selection/summary dock.
- Tablet: responsive canvas with collapsible filters and detail drawer.
- Mobile: full-screen map with a compact HUD, clear back/navigation, floor/zone/section navigation, accessible list alternative, bottom selection/checkout-summary dock and reachable controls that respect safe areas.
- Keep selected-seat count, category/price label (if supplied by the host), availability, and next action visible without covering the map.
- Support loading, empty, error, stale-data, unavailable-seat, hold-expired and WebGL-fallback states with clear recovery actions.

## 3. 2D map and navigation
- Fast initial venue overview with floors/zones/sections; drill down from venue → floor/zone → section → seats.
- Pan, zoom, fit-to-view, reset view and accessible zoom controls. Touch pinch/pan must not trigger accidental seat selection.
- Clear section labels, category legend, availability and selected states; do not rely on colour alone (use text, icon, pattern or shape).
- Search/filter by section, row, seat label, category, accessibility and availability where allowed.
- Floor and zone selector; breadcrumb/back navigation; preserve map position and selection when navigating where safe.
- Seat hit targets must be usable on touch; resolve overlapping/tiny seats with zoom, clustering or a list/detail fallback.
- Provide an equivalent keyboard-accessible seat list and announce selection/status changes to assistive technology.

## 4. 3D venue view
- Lazy-load a WebGL2/Three.js scene only when the buyer requests 3D or when a supported device can load it without delaying core 2D interaction.
- Procedurally derive venue geometry, seating decks, rows and seats from the same chart revision; no separate hand-authored 3D seat inventory.
- Camera controls: orbit/rotate, pan, zoom/dolly, reset and guided focus on selected section/seat. Provide visible controls and touch gestures; avoid trapping page scroll.
- Seat/section picking maps to the exact same stable IDs and availability state as 2D.
- Use instanced geometry/batched rendering and level-of-detail/culling for large venues. Keep scene loading, GPU memory and frame-rate budgets measurable; expose a 2D fallback when device limits are exceeded.
- Respect reduced-motion settings; provide a non-motion alternative and do not auto-spin by default.
- Do not require a 3D model upload to obtain a useful procedural venue preview.

## 5. Seat detail card and selection dock
- Selecting a seat opens a contextual card with section, row, seat label, category/tier label if provided, accessibility/view tags, buyer-facing notes/photo and availability.
- Actions are explicit: select, deselect, view from here (when supported), and close/back. A selected seat must be visibly and textually marked.
- Selection dock shows chosen seats, quantities, remove actions, total/price only when a trusted host/provider supplies price data, and the next configured action.
- Never calculate or invent checkout price from a category colour or chart default. Standalone SeatCanvas is a chart preview/selection component, not a payment processor.
- Enforce max selection and seat/GA rules server-side when inventory/holds are enabled. Client-side state is only a preview; server is authoritative for holds and availability.
- Multi-seat selection should provide clear conflict feedback if any requested seat becomes unavailable. Do not silently leave a partial selection when the operation is defined as all-or-none.

## 6. View-from-Here and panorama media
- Offer a View-from-Here action only when the selected seat/section has configured view media or a generated preview supported by the chart.
- Use panorama/360 media as an optional contextual enhancement with explicit loading and fallback; never block selection or 2D navigation.
- Media must be tied to chart revision and seat/section IDs; show provenance/description and accessible controls. Provide a static image/text alternative.
- Private editor reference plans must never be exposed as buyer panorama/background media without explicit publication.

## 7. Buyer filters and wayfinding
- Category/tier filter, availability, accessible seating types, aisle/limited-view tags, floor/zone/section and search.
- Wayfinding markers include entrances/gates, exits, stairs, lifts, step-free paths, toilets, first aid, information, parking and concessions where published.
- Accessible routes and seat tags have text descriptions. Organizer-provided accessibility information must not be represented as certified compliance.
- Filters must preserve selection where possible and explain when a selected item is hidden by the current filter.

## 8. State, URLs and API boundary
- Public API returns only the selected published revision and buyer-safe chart fields.
- URL state may encode chart/revision, floor/zone/section, view mode and non-sensitive map position; never include hold tokens, private IDs or personal data.
- Selection and holds use server endpoints with permission/rate-limit/validation controls. Hold tokens are opaque, short-lived, scoped and never exposed in shareable URLs or analytics.
- Handle stale revision, expired hold, network retry, duplicate request and inventory conflict states.
- Analytics must be privacy-minimal and configurable; never send customer/seat-selection details to third parties by default.

## 9. Accessibility and performance
- Keyboard navigation for map, floor/zone/section, seat list, seat card and selection dock; visible focus and predictable focus restoration.
- Screen-reader announcements for selected/deselected, unavailable, held, expired and error states.
- Contrast and non-colour indicators; accessible names for controls/markers; touch targets; reduced motion.
- 2D loads first. Lazy-load 3D, media and nonessential assets. Use chunking, caching, instancing, culling and graceful fallback.
- Test desktop, tablet and mobile, keyboard-only, screen readers, reduced motion, WebGL2 unavailable, low-memory devices and large charts.

## 10. Standalone acceptance criteria
- Buyer can open a published chart, navigate floors/zones/sections, inspect and select seats in 2D without any booking plugin.
- When WebGL2 is available, 3D preview shows the same chart and stable seat IDs; selecting in either mode updates the same selection.
- When WebGL is unavailable, the buyer still has a complete 2D experience and accessible seat list.
- Mobile HUD, seat detail card and selection dock work at narrow widths and with touch.
- No draft/private fields or hold secrets are returned by public endpoints.
- No checkout, payment, ticket issuance or provider-specific booking flow is implied by the standalone buyer preview.
