# Editor Designer Panel — source requirements

**Source:** User-uploaded “SeatLayer Deep Audit and Twin Development Plans for Editor Studio and Frontend 3D Buyer Experience” PDF, Development Plan 1. This file preserves the requirements relevant to the SeatCanvas editor. SeatLayer-specific details are product-reference targets, not a claim of affiliation or exact internal implementation.

## Workspace shell
- Header: chart title; 2D/3D preview switch; Undo/Redo; autosave draft indicator; Checks chip; Preview; Publish; overflow menu with New from Template, Paste from AI, and Import venue file (JSON/SVG/DXF).
- Left tool rail: selection/pan, sections, seating objects, venue/stage objects, wayfinding, category/seat-type painters, AI Copilot.
- Central 2D vector canvas: private PDF/image reference plan overlay and buyer-visible floor/background images; live 3D inspection is a later phase.
- Bottom category bar: create category with color/default price.
- Right contextual inspector: only controls relevant to selected object.

## Tool inventory and shortcuts
| Tool | Shortcut | Required behavior |
|---|---|---|
| Select | V | Select, move, resize, rotate sections, rows, tables, booths, GA and fixtures |
| Seat select | C | Target individual seats/chairs without selecting parent |
| Select similar | M | Select objects matching active type/category |
| Brush select | A | Drag-paint multi-selection |
| Pan | H / hold Space | Pan without moving objects |
| Section | O | Polygon click points, rectangle drag, curved section |
| Trace from plan / image | K | Trace outlines or detect printed seats from reference |
| Row | R | Straight row; segments, curved row, blocks, curved rows with aisles |
| Round table | T | Table with chairs; long-table subtool |
| Booth | B | Inline, corner, peninsula, island booking object |
| Standing area | G | General admission capacity zone |
| Focal point | F | Anchor toward which seats face |
| Text | X | Static map annotations |
| Stages / pitches / courts / fixtures | Tool rail menu | Place surfaces, counters, pillars, polygons, rectangles and lines |
| Wayfinding | W | Gates, step-free routes, exits, stairs, lifts, toilets, other signs |
| Paint category | P | Paint ticket category onto seats/rows/tables/GA |
| Seat types | Y | Paint accessibility/view tags |
| Edit points | N | Edit polygon vertices/edges/cut-outs |
| Help / quick search | ? / Ctrl+K | Shortcuts sheet and action search |

Context actions: Scan seats from plan; Fill by capacity; Plan seats (2–60 empty sections); Change seat count; Join areas; Edit boundary/outline; Add cut-out/empty space (rectangle/round); Straighten side/all sides; Copilot; bulk 360 panorama ingest.

## Inspector and geometry controls
### Section
- Name: unique public-facing section label.
- Category and Zone selectors.
- 3D height presets: Flat 0°, Gentle 8°, Stadium 22°, Steep 30°.
- Slope 0°–45°; tier: floor/1/2/3; height in metres or automatic.
- Boundary: rectangular/round cut-outs; curve slider -100..100; straighten one/all sides.
- Actions: Fill by capacity/Add seats; Change seat count with a metadata-loss preview.

### Fill / bulk seating
- Target seat count; Automatic or Exact row count.
- Row direction: Face focal point / Straight across.
- Numbering: Snake by row / Left to right / Right to left.
- Seat pitch and row pitch in real scale.
- Fit warnings with maximum capacity; Grow section to fit.
- Bulk Plan seats supports 2–60 sections, per-section target counts, shared spacing/direction/numbering, one undo for the batch; CTA disabled until all fit.

### Row labels and seat numbering
- Row name; aisle seats Start/End/Both/None/Use suggestion.
- Bulk row names Letters/Numbers; start at; reverse order; skip I/O; display prefix.
- Seat numbering direction Left→right/Right→left/From centre.
- Sequence 1,2,3 / odd / even / Roman / letters; number from first/last seat; start index and prefix.

### Repeat/split
- Circular copies: total sections, 360/270/180/90 sweep, direction, aisle clearance, prefix/start, copy seats; warn on overlaps/unsafe aisle.
- Mirrored copy: axis and mirror around zone/floor focal point; auto-assign unused section name.
- Divide with aisles: direction, 2–60 sections, aisle width, prefix/start; only before seats/rows/tables/booths/GA exist; simplify custom outlines first.
- Curve rows to fit: floor focal point or section outline, strength; preview moved vs kept-as-drawn; preserve seat metadata.

### Tables, booths, GA
- Table: individual chairs / whole table / flexible party; first chair and direction; chair number format; entrance and buyer note.
- Booth: inline/corner/peninsula/island (1–4 open sides), one booking; map name visibility, 8–24 pt, entrance, buyer note ≤160 chars, outline curve and cut-outs.
- GA: per-quantity / whole area (max 100) / party-size mode; wheelchair places within capacity; name visibility; live remaining capacity/SOLD OUT indicator.

## Media and floor setup
- Media hierarchy: Seat → Row → Section → Floor → Venue; standard photos and equirectangular 360 panoramas.
- Progressive previewUrl (e.g. 512×256 WebP) to high-resolution viewFromSeatUrl (e.g. 8192×4096 WebP); coverage tags exact-seat through venue-representative.
- Bulk panorama ingest targeting floor/section/row/seat.
- Floor entry paths: reference PDF/image, template (arena/theatre/stadium/opera/expo/wedding), guided complete venue, blank canvas, paste AI JSON, import SVG/DXF/JSON.

## Schema, validation and publishing
- Use one canonical chart document for 2D and 3D; keep accessibility and 3D elevation/slope in pluginExtensions.
- Global seat and single-box GA label uniqueness across floors.
- Reject self-intersecting outlines and cut-outs outside parent.
- Standard capacity cap 100,000 (optional large venue 200,000); single-party GA max 100.
- Optimistic concurrency; published event/chart snapshots immutable.
- Admin/Designer can edit; Viewer is read-only.
- Roadmap: state store/undo/schema/autosave; shell/tools/hotkeys; inspectors/geometry operations; 3D/media/preview; reference tracing/validation/AI import.
