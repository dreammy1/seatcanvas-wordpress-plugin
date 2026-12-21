# SeatCanvas chart lifecycle REST API v1

All routes use the `/wp-json/seatcanvas/v1` namespace and require a logged-in WordPress user authenticated through a WordPress REST nonce or an authorized application-password request. The API is for the standalone editor; no booking-provider or checkout routes are part of this contract.

## Capability and ownership rules

| Operation | Required capability | Object rule |
|---|---|---|
| List charts | `edit_seatcanvas_charts` | Editors see only charts they own. Users with `manage_seatcanvas` can see all non-archived charts. |
| Create chart | `edit_seatcanvas_charts` | New chart owner is always the authenticated user. |
| Read chart | `edit_seatcanvas_charts` | Owner or `manage_seatcanvas`. |
| Save draft | `edit_seatcanvas_charts` | Owner or `manage_seatcanvas`. |
| Duplicate chart | `edit_seatcanvas_charts` | Source must be accessible; the copy belongs to the authenticated user. |
| Publish chart | `publish_seatcanvas_charts` | Owner or `manage_seatcanvas`. |
| Archive chart | `edit_seatcanvas_charts` | Owner or `manage_seatcanvas`. |

The administrator role receives all three SeatCanvas capabilities during activation. Custom roles must be granted the appropriate capabilities by a site administrator. A chart's numeric database ID is not an authorization secret.

## Endpoints

### `GET /charts`

Returns non-archived charts visible to the current user. Managers receive all charts; other editors receive only their own.

### `POST /charts`

Creates a draft chart. Required JSON body:

```json
{
  "title": "Main Hall",
  "document": {
    "schema_version": 1,
    "chart": { "unit": "px" },
    "floors": [],
    "zones": [],
    "sections": [],
    "objects": [],
    "metadata": {}
  }
}
```

The document is validated against canonical chart schema v1. The response is `201` and includes `id`, `status` and `draft_revision_id`.

### `GET /charts/{id}`

Returns chart metadata plus the current draft and latest published immutable revision. Each revision contains its revision ID, revision number and parsed document.

### `POST /charts/{id}/draft`

Creates a new immutable draft revision. Required body fields: `title`, `document` and `expected_draft_revision_id`. The expected revision is the ID returned by chart creation or the most recent successful save. Send `0` only if the chart has no current draft.

The repository locks the chart row while checking the expected revision and writing the next revision. A stale editor receives HTTP `409` with error code `seatcanvas_revision_conflict` and the current revision ID; it must reload/resolve the newer draft rather than overwrite it.

### `POST /charts/{id}/publish`

Copies the current validated draft into a new immutable published revision. It never mutates a previous published revision.

### `POST /charts/{id}/duplicate`

Creates a new draft from the source chart's current draft, or latest published revision when no draft exists. Optional `title`; when omitted, a “(copy)” title is generated. The new chart and all new revision rows belong to the authenticated user. The chart document's stable element IDs are retained in the copy; if a later product requirement demands cross-chart globally unique element IDs, that will require a separately versioned identity policy.

### `DELETE /charts/{id}`

Archives the chart by setting status to `archived`. It is hidden from normal lists and cannot be edited or published. Revisions and audit history are retained; this is not a destructive database delete.

## Error behavior

- `400`: invalid title, invalid chart document or missing required request data.
- `403`: user has the editor capability but does not own the chart and is not a manager.
- `404`: chart is missing or archived.
- `409`: optimistic revision conflict or a source chart has no usable revision.
- `500`: persistence failure.

WordPress REST nonce/permission checks remain mandatory. The API never accepts an owner ID from the request body; ownership is derived from the authenticated user. Live inventory, holds, buyer selections, price, orders and payment data remain outside the chart document and are not exposed by these editor endpoints.
