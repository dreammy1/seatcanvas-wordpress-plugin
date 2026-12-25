# Development report: SC-14 bulk seat planning, numbering and section division

- Date: 2026-12-23
- Branch / commit / pull request: `feature/premium-editor-buyer-ui` · commit: `72043a2` · PR: https://github.com/dreammy1/seatcanvas-wordpress-plugin/pull/new/feature/premium-editor-buyer-ui (base `feature/sc-13-canvas-pro-polish`)
- Task ID: SC-14 (editor gap #4 — fill by capacity, bulk plan seats, repeat/split, row labels and seat numbering)
- Environment: Local Windows; PHP 8.3.33 (cli); Node.js v24.19.0 (`node --test`). WordPress / browser acceptance **Not run** locally (no local WP; see gaps).

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| A section can be filled from a target seat count with automatic or exact row count | Pass | `#sc-fill-dialog` + `planSeating()` in `assets/editor/seatcanvas-seating.js`; `generateSectionSeats()` in `seatcanvas-editor.js` |
| Row direction, seat pitch and row pitch are configurable | Pass | Seat pitch / row pitch inputs; direction select (L→R, R→L, from centre, snake) |
| Fit warning shows the maximum capacity and a "Grow section to fit" action | Pass | `planSeating` returns `maxCapacity`/`fits`; `updateFillPreview()` summary + `growSectionToFit()` |
| Row labels support letters/numbers, start, reverse, skip I/O and prefix | Pass | `rowLabels()` with 7 unit tests |
| Seat numbering supports sequential/odd/even/Roman/letters, start, prefix and from-first/last | Pass | `seatLabels()` with 5 unit tests |
| Rows can be renumbered (row prefix, first seat number, sequence, direction) from the inspector | Pass | Row inspector controls routed through `applyRowNumbering()` |
| A rectangular section can be divided into 2–60 sections separated by aisles | Pass | `divideWithAisles()` (5 unit tests) + `divideSectionWithAisles()` |
| Existing behaviour preserved; unit tests green | Pass | `npm run test:unit` → 77/77 pass |
| Installable plugin ZIP produced | Pass | `dist/seatcanvas-wordpress-plugin-0.1.6.zip` (28 entries) |

## Changes

- `assets/editor/seatcanvas-seating.js` (new, UMD helper — testable in Node and usable in the browser):
  - Labels: `toRoman`, `letterLabel`, `rowLabels` (letters/numbers, start, reverse, skip I/O, prefix), `seatLabels` (sequential/odd/even/roman/letters, start, prefix, from-first/last).
  - Planner: `rowBands` (row pitches across any boundary polygon), `seatsInSpan`, `planSeating` (target seats, auto/exact rows, seat/row pitch, returns `capacity`, `maxCapacity`, `fits`, `message`), `divideWithAisles` (2–60 sections, vertical/horizontal, aisle width).
- `tests/js/seatcanvas-seating.test.js` (new): 20 unit tests covering labels, banding, seat layout, target/exact planning, fit failure, and aisle division.
- `assets/editor/seatcanvas-editor.js`:
  - Added `seatingHelper` to the shell IIFE and `sectionBoundaryWorld()`, `centreOrder()`, `fillOptions()`.
  - Replaced the crude `fillSelectedSection()` with a planner-backed `generateSectionSeats(section, options)` plus the dialog flow: `openFillDialog`, `closeFillDialog`, `currentFillPlan`, `updateFillPreview`, `drawFillPreview`, `submitFillDialog`, `growSectionToFit`.
  - Added `applyRowNumbering(row)` and enriched the row inspector with Row prefix, First seat number, Seat sequence and Numbering direction controls.
  - Added `divideSectionWithAisles()` for rectangular sections.
  - Section inspector now shows "Fill / plan seats…" and "Divide with aisles…"; the command palette entry was updated.
  - The fill dialog is wired for open/close, live preview on input, `Escape`-to-close and a Tab focus-trap (matching the existing dialog pattern).
- `includes/class-seatcanvas-editor-admin.php`: enqueued `seatcanvas-seating` (added to `seatcanvas-editor` deps); added the `#sc-fill-dialog` markup.
- `assets/editor/seatcanvas-editor.css`: styles for `.sc-fill-row`, `.sc-fill-check`, `.sc-fill-preview` (SVG seat preview) and the disabled primary CTA.
- `seatcanvas.php`: version 0.1.5 → 0.1.6.

## Checks run

| Command | Result |
|---|---|
| `node --check assets/editor/seatcanvas-editor.js` | Pass |
| `node --check assets/editor/seatcanvas-seating.js` | Pass |
| `npm run test:unit` | Pass — 77/77 (includes 20 new seating tests) |
| `php -l includes/class-seatcanvas-editor-admin.php` | Pass |
| `php -l seatcanvas.php` | Pass |
| ZIP build + entry check | Pass — `dist/seatcanvas-wordpress-plugin-0.1.6.zip`, 28 entries incl. `seatcanvas-seating.js` |
| Browser / WP Playground acceptance | Not run locally |

## Known gaps / follow-up

- Circular/mirrored section copies and "curve rows to fit" (repeat/split roadmap items beyond divide-with-aisles) are not implemented.
- "Plan seats" batch across 2–60 selected sections with per-section counts and a single undo is not yet implemented (single-section fill is).
- Bulk row-name ranges (skip I/O for numbers, reverse order applied to existing rows) are partially covered by the fill dialog only.
- Remaining gaps unchanged: SVG/DXF import + "Paste from AI"; media/360 panoramas; Trace plan; AI Copilot.
- Hosted visual acceptance on desktop/tablet/mobile still required.

## Commit

- Commit SHA: `72043a2` (feature commit for this task; this report is updated in the following commit).
