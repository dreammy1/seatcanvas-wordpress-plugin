# Smart guides and seating studio

## Scope

This increment follows the [editor gap audit](editor-gap-audit-2026-12-24.md).
It adds continuous drag snapping and an initial parametric bowed-row workflow
to the standalone editor. It does not require a booking integration.

## Smart guides

Open **Smart guides** in the editor tool rail or quick search. Object alignment
is enabled by default. Grid snapping is optional and uses the selected
group's top-left bound as its anchor. Set the grid size in chart units.
The editor shows pink object guides and amber grid guides during a drag.
Hold Alt to bypass snapping temporarily. Preferences are stored in the current
browser when local storage is available.

Alignment considers edges and centres of other items on the active floor.
A sorted index is built once per drag. Linked children move with the selected
section, row or table. Dragging remains one undo operation.

## Seating studio

Select an empty section and open **Fill / plan seats**. Choose **Bowed / fan**
and set the total bow angle from -60 to 60 degrees. The sign changes the
direction of the bow. Set the target, pitch and numbering as usual. The preview
updates before insertion. Generated seats retain normal editable IDs and
individual tangent rotations. The section is checked for boundary and cut-out
intersections in bowed mode. Existing seats or rows in the section block a
new fill. The chart object limit is checked before insertion.

Bowed layouts require at least 24 chart units of seat pitch. The planner reserves
extra inset for the bow and may report that the requested layout does not fit.
Adjust the section, angle or pitch and review the preview. Growing a section
automatically is currently available for straight layouts only.

## Remaining work

- Add focal-point-driven and radial bowl layouts, independent aisle placement
  and multi-section generation with one batch preview.
- Add persistent parametric constraints and a safe regeneration workflow that
  preserves seat identity and checks held/sold inventory before removal.
- Add drag-time distance labels, angle snapping, rulers and explicit guide
  controls for complex overlapping selections.
- Verify visual quality and touch interaction on physical devices and with
  screen readers. Automated Chromium tests cover the workflow, not that
  complete acceptance matrix.

See the [development report](../reports/development/2026-12-24-smart-guides-seating-studio.md)
for test evidence.
