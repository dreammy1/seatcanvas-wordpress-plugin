# Editor Designer Panel gap audit

Date 2026-12-24

## Scope and method

Compared [the source requirements](product/editor-designer-panel-requirements.md)
and [the expanded specification](editor-designer-panel-plan.md) with the
WordPress editor, geometry, seating, library, validation and persistence code.
This is a source audit with focused automated checks. Status describes code
coverage and available controls. It does not certify visual parity, accessibility
or behavior on every device.

**Implemented** means a corresponding code path exists. **Partial** means a
limited path exists or acceptance evidence is missing. **Missing** means no
complete path was found. The audit uses the current branch after the precision
changes described below.

## Workspace and tools

| Requirement | Status | Evidence and remaining gap |
|---|---|---|
| Header, title, undo/redo, draft state, checks, preview, publish | Implemented | Editor admin markup and editor.js history, save, validation and publish handlers. Preview uses current draft. Test failure and conflict recovery in WordPress. |
| Header overflow and new from template | Partial | Template library and chart import exist. Consolidate entry points if the exact overflow interaction is required. |
| AI paste | Missing | No safe AI import workflow. Existing JSON import is not an AI assistant. |
| Selection, seat selection, similar, brush, pan | Implemented | Editor tool handlers, pointer sessions and selection sets. Brush uses a rectangle. Freehand lasso is absent. |
| Rectangle/polygon/curved section | Partial | Rectangle and polygon tools, boundary curve control. Curvature is a section parameter; independent edge curves and straighten-one/all are absent. |
| Trace from plan and scan printed seats | Missing | Trace is explicitly disabled. Secure private reference upload and tracing are pending. |
| Rows and blocks | Partial | Seating planner, linked rows, repeat, mirror, split and rectangular divide-with-aisles. Curved section planning exists. A general segmented/fan row editor and fully guided curved rows with aisles need acceptance work. |
| Tables, booths, GA | Partial | Round table placement, linked chairs, booking-mode fields, booth layouts and GA capacity controls exist. Long-table subtool, full chair placement editor and GA join semantics need work. |
| Focal point, text, venue fixtures, wayfinding | Partial | Focal point, labels, venue object palette and wayfinding types exist. Verify all requested marker types, visibility and accessible descriptions end to end. |
| Category and seat-type painting | Partial | Targeted painting and category controls exist. Brush size, scope preview and complete tag vocabulary need work. |
| Polygon point and cut-out editing | Partial | Insert/delete/drag vertices and rectangle/round cut-outs exist. Cut-outs require straight, unrotated rectangular sections. Edge editing and arbitrary outline cut-outs remain open. |
| Help and shortcuts | Partial | Help sheet and command search exist. Configurable shortcuts and complete browser/OS conflict handling remain open. |
| Zoom, fit, touch, responsive shell | Partial | Canvas zoom/pan/fit, pointer handling and responsive CSS exist. Browser shell smoke tests cover five widths. Full editor touch and screen-reader acceptance remains unverified. |
| Grid/object snapping, rulers, alignment | Partial | **New** precision dialog previews one-shot grid snap, alignment and equal-gap distribution. No persistent drag snapping, object guides, ruler or minimap. |
| Lock, group, duplicate, delete | Partial | Linked sections/rows/tables support grouped operations and duplicate/delete. General user-defined groups and lock controls are not implemented. |
| Inspector and multi-edit | Partial | Selection-aware controls and geometry fields exist. Multi-selection displays guidance; no mixed-value common-property editor. |

## Geometry, generation and data

| Requirement | Status | Evidence and remaining gap |
|---|---|---|
| Floors, zones, sections and 3D slope | Implemented | Section inspector exposes slope, tier and explicit/automatic front elevation in plugin extensions. Verify visual results across venue types. |
| Stable seat identities | Partial | Linked objects and renumbering retain IDs. Duplication creates new IDs. Destructive count changes need a dedicated metadata and inventory impact preview. |
| Row numbering | Partial | Prefix, start, reverse direction and sequential/odd/even/Roman/letter seat sequences exist. Verify bulk row naming, centre-out, snake and skip-I/O across every workflow. |
| Capacity fill and physical pitch | Partial | Planner supports target count, row count, spacing, fit checks and rectangular grow. Validate physical calibration and focal orientation with reference fixtures. |
| Bulk fill 2–60 sections | Partial | Rectangular divide-with-aisles supports 2–60. This does not establish the specified per-section bulk fill workflow with a single atomic undo. |
| Seat inspector | Partial | Label/number, category and accessibility fields exist. Complete authorized inventory status, photo, note and history controls remain open. |
| GA and booth | Partial | GA capacity and party limits, booth layout/open sides, visibility and note controls exist. Verify sellable-unit semantics and joins with reservation services. |
| Seat overlaps and boundaries | Partial | Polygon fill and cut-out checks exist. **New** floor-level overlap review selects candidate pairs. It uses bounding boxes, is bounded and is advisory. It does not replace publish validation. |
| Canonical 2D/3D data | Implemented | Editor and buyer scene builders consume the chart document and stable IDs. Scene geometry and viewpoint accuracy require visual acceptance. |
| Validation and immutable publish | Implemented | Client checks, server Chart_Validator, draft revisions and published revision creation. Verify concurrent writes with a real database. |
| Draft concurrency and recovery | Partial | Expected revision conflict checks and autosave exist. This change preserves dirty edits made while a save is in flight. Durable local recovery and conflict merge remain open. |
| Revision history and rollback | Partial | Revision storage and duplication exist. A complete history/restore-as-new-revision UI and inventory migration preview remain open. |
| Roles and permissions | Partial | Edit, publish and manage capabilities guard admin/REST routes. Verify Designer and Viewer role provisioning and read-only acceptance. |
| Capacity limits | Partial | Current chart validation limits objects to 20,000. Separate seat-run code has a 100,000 limit. The specification's optional 200,000-seat chart is not demonstrated by this editor. |

## Library, media and import

| Requirement | Status | Evidence and remaining gap |
|---|---|---|
| Editable original templates | Implemented | Library builds canonical fragments, searches by name/category and saves selection. Insertion remaps IDs. Add richer tags, duplicate and preview controls. |
| Library import/export | Implemented | Versioned JSON inspection, size limit and shared library endpoints exist. Test malformed and large inputs in WordPress. |
| Chart and venue JSON import | Partial | Chart JSON and versioned venue conversion have preview and warnings. Source-specific geometry can be approximate. Check real fixtures and unsupported-field reports. |
| SVG/DXF import | Missing | No complete format adapter with safe parsing, mapping and preview. |
| Private reference PDF/image | Missing | WordPress media use for panoramas does not provide a private reference overlay. |
| Buyer-visible background image | Missing | Requires an explicit separate opt-in and access policy. |
| Seat-to-venue media hierarchy | Partial | Panorama records and scope controls exist. Verify photo fallback and coverage labels for each level. Bulk 360 ingest is missing. |
| AI assisted geometry | Missing | No reference detection or review workflow. Any future proposal must retain explicit approval before document mutation. |

## New tools in this change

### Precision layout

Select canvas items, then open **Precision layout** in the tool rail or search
for it in quick search. Choose an edge/centre alignment, equal horizontal or
vertical gaps, or grid snapping. Alignment uses the first independently selected
item as the reference. Distribution keeps the outer items fixed. Grid size is
in chart units. The dialog previews offsets before Apply. A section or linked
row/table moves its descendants once, and the operation uses one undo checkpoint.
The tool rejects cross-floor selections, locked records, invalid geometry and
moves outside chart bounds. It supports up to 500 selected IDs.

This is a one-shot layout operation. It does not automatically resolve collisions
or preserve every constraint for independently moved seats. Review overlaps
and section boundaries before publishing.

### Seat overlap review

Open **Review seat overlaps** to scan the active floor. Select a candidate pair
to inspect it on the canvas. The spatial index limits comparisons and returns
at most 100 pairs. An incomplete scan is explicitly labelled. Rotated bounding
boxes can produce false positives. The tool never moves seats automatically.

### Autosave protection

An edit made while a draft save is in flight now remains dirty and schedules a
follow-up save. Responses for a different loaded document do not clear its
state. Server conflict handling remains in place. Browser interruption recovery
and database-level concurrent-write stress testing remain separate work.

## Recommended development order

| Priority | Proposal | Acceptance |
|---|---|---|
| P0 | Safe seat-count changes and inventory impact preview | Show retained/removed IDs, metadata and held/sold conflicts. Block unsafe removal. Publish a new revision without altering existing reservations. |
| P0 | Draft recovery and conflict resolution | Recover interrupted work locally, clearly identify revision conflicts, and let the editor compare or discard changes without overwriting another author. |
| P1 | Persistent smart guides and constraints | Configurable grid, object snapping, ruler and distance readouts. Preview alignment while dragging and allow precise numeric overrides. |
| P1 | Parametric row and bulk seating studio | Generate curved/fan/segmented rows and aisles with per-section fit results, stable IDs and one undo per batch. |
| P1 | Geometry quality dashboard | Extend the new overlap review with exact rotated intersection, out-of-section and cut-out checks, severity and targeted navigation. Keep scans bounded. |
| P1 | Multi-select inspector and reusable groups | Expose common fields with mixed values, group/ungroup and lock/unlock. Apply changes once with undo. |
| P1 | Private plan overlay and calibration | Securely attach PDF/image, set two-point scale and opacity, lock the reference and keep it private by default. |
| P2 | Assisted tracing and seat detection | Generate a reviewable proposal from an approved reference; display confidence and reject/accept per group. Never silently replace existing seats. |
| P2 | SVG/DXF import and bulk panorama ingest | Validate untrusted files, limit complexity, preview mapping and losses, and preserve provenance. |
| P2 | Visual regression and accessibility matrix | Compare representative arena, theatre and accessible seats at desktop and mobile sizes; test keyboard, touch and screen reader workflows with actual WordPress. |

The priority order is a recommendation. Start with identity and inventory safety
before automated geometry changes that may affect sold seats. SeatCanvas owns
the editor and shared inventory independently of booking adapters.

## Evidence locations

- [Editor UI and enqueue](../includes/class-seatcanvas-editor-admin.php)
- [Editor behavior and validation](../assets/editor/seatcanvas-editor.js)
- [Geometry](../assets/editor/seatcanvas-geometry.js) and [seating planner](../assets/editor/seatcanvas-seating.js)
- [Precision planning and overlap review](../assets/editor/seatcanvas-precision.js)
- [Template library](../assets/editor/seatcanvas-library.js)
- [Server validation](../includes/class-seatcanvas-chart-validator.php) and [revision repository](../includes/class-seatcanvas-chart-repository.php)
- [Development evidence](../reports/development/2026-12-24-editor-precision-audit.md)
