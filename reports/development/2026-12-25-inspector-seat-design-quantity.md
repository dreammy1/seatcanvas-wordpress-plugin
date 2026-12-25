# Development report: Inspector seat design and quantity controls

- Date: 2026-12-25
- Branch: feature/inspector-seat-style-quantity
- Task ID: Inspector seat design and quantity
- Plugin version: 0.1.27
- Environment: PHP 8.3 and Node.js. Authenticated WordPress editor and hosted 3D review were not run.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Choose seat designs from the inspector for seats, rows, sections and zones | Implemented | Persisted `seat_style` overrides with nearest-scope inheritance |
| Choose a default seat design per category | Implemented | Category editor field and buyer model default |
| Show selected design in 2D and 3D buyer views | Implemented | 2D seat glyphs and 3D chair mesh profile variations |
| Set row seat quantity | Implemented | Row count resizes its physical seats and keeps retained IDs |
| Show seat quantity for sections, zones and categories | Implemented | Inspector scope counts; section has the existing seat planner action; category list shows assigned seat count |
| Keep one ticket per physical seat | Implemented | Individual seat displays fixed quantity 1, matching the inventory contract |

## Changes

- Added Theatre, Standard, Dining, Folding, Armchair, Recliner, Stool, Bench and Sofa for two design choices.
- Category defaults inherit down to zone, section, row/table and individual seats. More specific explicit styles override inherited values.
- 2D editor seat markers now draw different seat silhouettes. Buyer model carries the resolved design and the 3D scene applies style-specific chair proportions.
- Row quantity editing retains existing seat IDs when possible, creates seats along the existing row axis, renumbers after changes, and confirms before deleting seats. Removed seat-specific accessibility metadata is cleared with removed seats.
- The category list reports its assigned seat count. The section and zone inspectors report their current descendant seat counts. A section can open the existing fill planner from that panel.

## Checks run

| Command or test | Result | Notes |
|---|---|---|
| `node --check assets/editor/seatcanvas-editor.js` | Pass | |
| `node --check assets/editor/seatcanvas-categories.js` | Pass | |
| `node --check assets/buyer/seatcanvas-buyer-core.js` | Pass | |
| `node --check assets/buyer/seatcanvas-buyer-3d.js` | Pass | |
| `npm.cmd run test:unit` | Pass | 107 tests |
| Authenticated editor and responsive visual QA | Not run | Requires a live WordPress editor session |
| 3D browser screenshot comparison | Not run | Chair profile changes need visual review across styles |

## Known gaps and risks

- Section and zone seat totals are summaries. Adding/removing seats at those scopes still uses the section seating planner and its existing empty-section limitation.
- Category seat count is a live summary of seats assigned through explicit or inherited category values. Category controls do not create physical inventory.
- Individual seat quantity is intentionally fixed at one. General admission remains capacity based.
- The 3D styles are procedural chair profile variations, not imported per-style furniture models. They need visual review at small seat scales and on mobile.

## Next suggested task

- Add a previewable bulk seat planner that can reconcile a requested target across populated rows while preserving stable IDs and seat metadata. Then visually validate every seat style in the editor and buyer's 3D view.

- Implementation commit: 5ecd18911588cc729bcdbce3b6a229b63c31a0db
