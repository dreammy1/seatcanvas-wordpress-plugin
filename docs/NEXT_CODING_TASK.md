# Next coding task: SC-11 editor validation and interaction QA

**Current implementation:** SC-10 canonical Structure panel is in review on its own stacked feature branch.

## SC-10 delivered

- Toolbar Structure button opens/closes a dedicated hierarchy panel beside the canvas.
- The tree is derived from the canonical chart document only: floors, zones, sections and object records.
- Rows and tables own their referenced/related seat children in the tree, without duplicating seat nodes.
- Unzoned sections, orphaned containers and objects without a matching floor remain visible under an Unassigned floor group.
- Tree rows are rebuilt after document mutations; canvas selection synchronizes the highlighted tree item.
- Selecting a floor or zone switches the canvas floor; selecting a section/object selects it on canvas and changes to the Select tool.
- Panel supports disclosure controls, keyboard focus, Escape-to-close and responsive layout.

## Next validation gate

- Install the SC-10 package on a disposable WordPress staging site.
- Verify new/delete/duplicate/rename/floor-zone assignment operations immediately update the tree.
- Verify canvas click, multi-selection and tree click keep highlights synchronized across floors.
- Verify row/table seats appear only beneath their owning row/table.
- Verify the panel works at desktop, tablet and mobile widths and does not cover the canvas controls.
- Do not merge until browser acceptance is recorded.
