# SeatCanvas Editor Designer Panel — Product Specification

**Authority:** User-supplied *Development Plans for Editor Studio and Frontend 3D Seat Selection* (17-page PDF attachment; the upload was PDF, not DOCX). This document carries forward the requested editor-panel features into SeatCanvas. Implement original SeatCanvas UI, wording, icons, artwork and starter templates; do not copy SeatLayer proprietary assets, source code or SDK.

## 1. Goal and workspace architecture

Build an embedded, white-label Venue Designer Studio. A single canonical, versioned chart document drives the 2D editing canvas, buyer 2D map and procedural 3D venue preview; do not maintain separate 2D/3D data models.

The studio has four zones:
1. **Top header:** chart title; 2D/3D preview switch; Undo/Redo; draft autosave indicator; validation/checks status; buyer Preview with return and overflow actions; Publish; overflow actions for new chart from template, AI-assisted paste (only if implemented safely), and JSON/SVG/DXF import.
2. **Left tool rail:** selection/navigation, sections, seating objects, venue/stage objects, wayfinding, category/seat-type painters and optional AI assistant.
3. **Central canvas:** interactive vector editor; optional private reference plan (PDF/image) and optional buyer-visible floor/background image; instant 3D inspection.
4. **Bottom category bar + right contextual inspector:** create/manage categories (colour and optional ticket-tier reference); inspector shows settings relevant to current selection only.

Drafts must never be exposed to buyers. Publishing creates an immutable revision. Publishing is disabled until required checks pass, with actionable validation errors.

## 2. Tool rail and keyboard shortcuts

Every implemented tool has a tooltip with its name and shortcut. Shortcuts must be configurable where they conflict with browser/OS behavior, and must not intercept typing in text fields.

| Group | Tool | Shortcut | Required behavior |
|---|---|---:|---|
| Selection | Select | V | Select, move, resize, rotate sections, rows, tables, booths, GA areas and fixtures. |
| Selection | Seat select | C | Target an individual seat/chair without selecting its parent. |
| Selection | Select similar | M | Select objects matching active object's type/category for bulk edit. |
| Selection | Brush select | A | Drag-paint selection across seats, rows and objects. |
| Navigation | Pan | H / hold Space | Pan without moving objects. |
| Sections | Section | O | Polygon by corner clicks, rectangle drag, and curved/fan boundary modes. |
| Sections | Trace from plan/image | K | Trace boundaries and assist seat detection over an attached reference plan. |
| Seating | Row | R | Straight row; segmented row; curved row; block of rows; curved rows with aisles. |
| Seating | Round/long table | T | Place table and configure chairs/seats. |
| Seating | Booth | B | Single-booking box, suite or expo stand. |
| Seating | Standing area | G | GA capacity zone (pit, terrace, lawn). |
| Venue | Focal point | F | Stage/centre-ice anchor used to orient seating. |
| Venue | Text | X | Static map annotation. |
| Venue | Stages/pitches/courts/fixtures | Tool rail | Place venue-specific surfaces, bars, pillars, polygons, rectangles and lines. |
| Wayfinding | Wayfinding | W | Gate/entrance, step-free route, exits, stairs, lifts, toilets and signs. |
| Tagging | Paint category | P | Paint category onto seats, rows, tables or GA zones. |
| Tagging | Seat types | Y | Paint accessibility/view tags (wheelchair, companion, aisle transfer, limited view, premium, etc.). |
| Geometry | Edit points | N | Edit vertices/edges, custom outlines, curves and cut-outs. |
| Utilities | Help / quick search | ? / Ctrl+K | Shortcut sheet and searchable actions/help. |

Context actions include Scan seats from plan, Fill by capacity, Plan seats (bulk fill 2–60 empty sections), Change seat count, Join areas, Edit boundary/outline, Add cut-out/empty space, and relevant object-specific actions. A batch operation must be undoable as one action.

## 3. Contextual inspector requirements

Inspector content is selection-aware; multi-selection exposes only common properties plus explicit mixed-value controls.

### Chart and category
- Chart title/description, dimensions and measurement units/scale.
- Categories: name, colour, swatch, ordering, buyer legend visibility and optional external ticket-type mapping. A category is a classification/style/mapping key, **not** the standalone source of price authority.
- Palette, typography, label size/colour, seat glyph/shape/size, selection state, background and optional buyer-visible floor image.
- Contrast warnings and non-colour state labels.

### Sections and floors
- Name/label, floor and zone, shape/boundary, geometry, position, rotation, scale, category default, buyer note/photo, label position/angle/size, focal direction and 3D elevation/rake.
- Polygon, rectangle and curved/fan outlines; vertex/edge editing; add internal cut-outs for pillars, stairwells and tunnels. Seat generation must not place seats inside cut-outs.
- Multiple floors/zones; each section belongs to one floor and one zone.
- 3D slope presets (flat 0°, gentle 8°, stadium 22°, steep 30°), custom slope 0–45°, tier/deck count, explicit height in metres or automatic height derived from tier/slope.
- Curve edge adjustment from -100 to 100; straighten one/all edges.

### Rows and seats
- Straight, segmented, curved and fan rows; spacing, rotation, aisle at start/end/both/none, focal-point-facing or straight orientation.
- Seat count and row count; seat pitch and row pitch; row/seat naming; prefix; first/last number; left-to-right, right-to-left, centre-out and snake numbering; optional skip I/O; reverse row order.
- Stable internal seat IDs never change when display labels are renamed or renumbered.
- Seat-level inspector: immutable ID, buyer label, category, seat type, accessibility tags, aisle/limited-view state, inventory status (buyer-safe), photo/note and audit history where authorized.
- Change-seat-count preview must show seats that would be removed and metadata at risk. Never silently delete sold/held seats or mutate their identity.

### Capacity fill and bulk generation
- Target seat count; automatic or exact row count; row direction; numbering mode; physical seat/row pitch.
- If requested capacity does not fit, show the maximum fitting capacity and explain the constraint.
- Grow section to fit while preserving true physical seat scale.
- Bulk fill supports 2–60 selected empty sections with per-section seat counts and shared spacing/direction/numbering. Disable final action until every section resolves; one Undo reverses the batch.

### Tables, booths and GA
- Round/square/long table geometry and chair count/positions; booth/box/suite as a selectable sellable unit; GA zone with capacity and mode (sell by unit or by person).
- Category, buyer label, access tags, aisle/wayfinding context and capacity.
- Join GA areas with explicit confirmation of resulting per-person/unit selling semantics.

### Venue objects and wayfinding
- Stage variants (flat, thrust, runway, in-the-round), screen, sports pitch/court/ice surface, bar/concession, control desk, pillar, wall/rail, polygon/ellipse/rectangle, line/path and text.
- Entrance/gate, exit/emergency exit, stairs, lift, step-free route, toilet, first aid, information, parking and merch markers.
- Every buyer-visible marker has an accessible name/description and configurable visibility.

### Accessibility and seat types
- Wheelchair space, companion, limited mobility, aisle transfer, step-free, hearing/CART/sign-language, low-vision/sensory, premium, obstructed/restricted-view tags.
- Organizer-authored buyer notes and filters. Do not claim legal/regulatory certification.

## 4. Canvas editing behavior
- Pointer, touch and keyboard operation; zoom, pan, fit-to-view, optional minimap, grid/rulers, snap-to-grid/object, lasso/brush selection, multi-select, lock/unlock, duplicate, delete, group, align/distribute, rotate and resize.
- Undo/redo for every meaningful edit; autosave draft with visible state and recovery after interrupted sessions.
- Selection handles and contextual actions must be usable at mobile/tablet breakpoints; provide property drawer when side panel cannot fit.
- Reference-plan image/PDF is private editor material by default. Buyer-visible background imagery is a separate explicit setting.
- Category/seat-type painting must support brush size, target scope, preview and undo.
- Avoid accidental object movement while panning or editing text.

## 5. Templates, import/export and media
- Original starter blocks/templates: curved rows with aisles, balcony, standard rows, standing pen, tables, booths, terrace and accessible platform.
- Search/filter/preview/duplicate templates; tags/category/venue type; save personal templates. Placed blocks become ordinary editable chart objects.
- Import JSON/SVG/DXF with format detection, preview, validation, explicit field mapping and unsupported-field report. Never silently discard unsupported properties. Treat all files as untrusted; enforce size, depth, object-count and geometry limits.
- SeatLayer JSON support must be implemented only through versioned adapters and real sample fixtures. Do not embed SeatLayer SDK or claim all SeatLayer formats are compatible without evidence.
- Media library supports private reference plans and explicitly buyer-visible images, with file type/size validation and safe access controls.

## 6. Unified chart model and lifecycle
- One canonical versioned chart JSON drives editor, 2D buyer map and 3D scene.
- Stable IDs for chart, floor, zone, section, row, seat, table, booth, GA and fixtures.
- Draft autosave; validation; immutable published revisions; version history; rollback as a new revision; preview; duplicate; export; template save.
- Event/provider binding is future adapter metadata; core chart data must not depend on LatePoint.
- If chart changes while inventory exists, show migration preview and conflicts. Published revisions remain immutable and old buyer sessions/holds remain pinned to the revision they started against.
- Maintain provenance and checksums for imports and revision documents.

## 7. Editor acceptance criteria
- A user can create a chart, add floors/zones/sections/rows/seats/tables/booths/GA/venue objects, edit each through the correct inspector, save/reload a draft, undo/redo, validate and publish.
- 2D and 3D preview derive from identical chart data and stable seat IDs.
- Import preview reports supported and unsupported data; invalid/oversized files are rejected safely.
- Seat count changes preserve stable identities and warn before metadata loss.
- Keyboard, touch and screen-reader workflows are tested; no colour-only status.
- No LatePoint or other booking plugin is required for any editor capability.

## Templates library

Use the editor top bar to open the [3D templates library](template-library.md). Apply editable components, save selections to the shared catalog, and exchange libraries as SeatCanvas JSON.
