# Next coding task: SC-04 responsive standalone 2D editor MVP

**Task ID:** SC-04  
**Status:** Ready after SC-03 review and WordPress runtime QA  
**Branch:** create `feature/sc-04-2d-editor` from the approved SC-03 base after its dependency chain is merged.

## Objective

Build the functional standalone 2D chart editor on top of the canonical chart schema and authenticated chart lifecycle API. The editor must create and edit floors, zones, sections and geometry objects while preserving stable element IDs.

## Required source requirements

Before implementing detailed screens and interactions, reopen the user's DOCX requirements for the editor panel and buyer-facing experience and turn every stated feature into a traceable acceptance checklist. The DOCX was not available in the Library search during SC-03; do not infer missing details or silently replace them with generic seat-editor features. The current scope below is the technical MVP foundation, not a substitute for the DOCX.

## Technical MVP scope

1. Responsive editor shell with clear chart list, create/open, save state and publish controls.
2. 2D canvas with pan/zoom, selection, keyboard-accessible object selection and viewport fit.
3. Floor, zone and section management backed by canonical document IDs.
4. Create, select, move, resize, rotate, duplicate and delete supported geometry objects.
5. Seat and row creation with stable UUID identity and safe renumbering.
6. Inspector panel for selected object geometry and supported properties.
7. Undo/redo with a bounded, predictable history model.
8. Draft autosave/manual save through the REST API using `expected_draft_revision_id`; handle HTTP 409 without overwriting remote edits.
9. Publish flow with clear confirmation and immutable published revision feedback.
10. Touch-friendly responsive controls, keyboard support, visible focus and reduced-motion support.

## Acceptance criteria

- Editor reads/writes canonical schema v1 only; no parallel client-only data format becomes authoritative.
- Stable IDs survive moves, resize, rotation, label edits, row renumbering and save/reload.
- Floors, zones and sections preserve valid parent references; destructive parent operations show a reassignment/delete preview.
- Save state clearly distinguishes unsaved, saving, saved and conflict/error.
- Stale revision conflicts never silently overwrite a newer draft.
- 2D editor works without WebGL and remains usable on mobile/tablet widths.
- Keyboard and touch operations have equivalent core workflows.
- Browser E2E tests cover create/edit/save/reload/publish and conflict recovery.
- All detailed editor-panel requirements from the user's DOCX are mapped to tests or explicitly recorded as deferred with rationale.
- No LatePoint or other booking integration is added.

## Out of scope

Do not implement buyer-facing seat selection, inventory holds, checkout, payment, 3D rendering or LatePoint integration in SC-04. Do not merge or deploy without the user's approval.
