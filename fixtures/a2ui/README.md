# A2UI fixtures

This directory separates two A2UI fixture types:

- [`snapshots/`](snapshots/) contains standalone v1.0 operation snapshots
  discovered by the A2UI Preview Lab [Snapshot mode](/playgrounds/a2ui-lab?mode=snapshots).
- [`template-flow-examples/`](template-flow-examples/) contains captured output
  and hydration data from backend A2UI Express template flows. These are not
  snapshot playground templates; see the
  [template flow guide](../../docs/a2ui-template-flow.md).

## Snapshot fixture format

Add a `.json` file to `snapshots/` to make a snapshot available in the web
app's A2UI Preview Lab. Snapshot mode opens the fixture in an editable JSON
buffer with live validation, preview, reset, copy, and export actions. Invalid
edits keep the last valid preview visible while reporting the validation error.
Drafts stay in memory while switching Preview Lab modes. They remain browser
only and do not change the fixture file. The selected starter is
stored in the URL's `fixture` query parameter; use **Copy fixture link** to
share it. Reload the playground to pick up new files; no frontend registry
update is needed.

## Fixture format

Each file must contain a non-empty `operations` array. Every operation must use
A2UI version `1.0`, and the array must include a `createSurface` operation with
a `surfaceId`. Operations can include later updates, such as `updateDataModel`.

```json
{
  "title": "Summary card",
  "description": "A short description shown beside the preview.",
  "operations": [
    {
      "version": "1.0",
      "createSurface": {
        "surfaceId": "sample-summary",
        "catalogId": "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json",
        "components": [
          {
            "id": "root",
            "component": "Text",
            "text": { "@path": "/title" },
            "variant": "h3"
          }
        ],
        "dataModel": { "title": "Synthetic sample" }
      }
    }
  ]
}
```

The title and description are optional; the filename supplies a fallback title.
Invalid JSON, missing surfaces, and non-v1.0 snapshots are listed as warnings
in the playground and skipped. The playground also summarizes each message so
you can see whether surface structure and data arrive together or separately.
Select a message to preview the surface at that point and highlight its operation
in the JSON editor. The component hierarchy links each ID to its JSON definition;
data paths link to their update operation. The rendered surface supports light and
dark preview themes. Expand a data message to inspect its initial or updated value.
The feedback form fixture exercises local TextField state and captures button
actions in the preview without sending them to an agent.
