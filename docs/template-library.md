# 3D templates library

Open **SeatCanvas → 2D Editor**, select or create a chart, and choose **3D templates library** in the top bar. Search by name or category, then choose **Apply**. Components are inserted near the center of the current canvas view and can be selected, moved, resized, recolored and edited using the normal editor. Use **3D** to inspect their height and seating slopes. Return to **2D** to edit.

The catalog includes seating blocks, floors and boundaries, stages, fields and courts, landmarks and five complete venue layouts. The layouts are original SeatCanvas designs built from editable shapes, sections, rows and seats. Applying a template creates new IDs for its components and seat links. The Venue floor template creates a floor and the Seated zone template creates a zone. Multi-zone layouts retain their zones when inserted.

## Shared templates

Select a section, row, table, shape or multiple items on the canvas, open the library and choose **Save selection to library**. A section includes its linked rows and seats. Saved templates are available to chart editors on the same WordPress site.

**Export library** downloads a version 1 SeatCanvas template-library JSON file containing built-in and saved templates. **Import library** validates the file and merges templates by ID into the shared library. An existing ID is replaced. The exchange format supports up to 100 templates, 2,500 objects per template and 8 MB of stored data. Export before importing if you need a copy of the previous library.

The six example files supplied for design guidance informed the choice of venue layouts and components. The library exchange accepts SeatCanvas library JSON. Direct conversion of another platform's chart JSON is a separate workflow and is not included in this library exchange. The existing hockey import preview remains available for inspecting supported source exports.

## Editing in 3D

The 3D studio is a read-only view of the current draft. Select a shape in 2D to change its fill, outline or 3D height. Select a section to edit its slope and elevation. Use the Edit points tool on polygon shapes to adjust vertices. The 3D view depends on WebGL availability.
