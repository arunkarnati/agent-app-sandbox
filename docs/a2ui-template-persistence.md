# A2UI template persistence

This guide owns the local save-and-reuse flow for rendered A2UI surfaces. The
[A2UI template flow](a2ui-template-flow.md) covers model-generated and
backend-authored templates with process-local caching.

## Try a starter template

Start the Agent API from the service controls above the probe. On the first
template-list request, the API adds two synthetic examples to the local
database: a project status card and a review card. Select either in **Render
saved structure**; the page fills the hydration JSON from that template's
required bindings. Click **Render / redraw surface** and inspect the result in
**Surface preview**. Edit a value and render again to see the same structure
draw with different data.

The starter templates are saved structures, not live chat results. They let you
inspect selection, binding paths, hydration, and rendering without first asking
the agent to create a surface.

## Save a rendered surface

Open [`/probes/a2ui-template-cache`](/probes/a2ui-template-cache), use the
shared chat session, select **Save reusable structure**, and create a v1.0
surface. In **Save
current surface**, give it a name and click **Save
template structure**. The backend removes
data-model updates before decompiling the remaining structure to Express. It
stores the Express source, required binding paths, protocol version, catalog
identity, and surface ID in the ignored local database
`services/agent-api/.local/a2ui_templates.sqlite3`. It does not store raw
operations or hydrated record data.

## Reuse the saved template

Choose the saved template, edit the prefilled JSON object to provide values for
the listed required binding paths, and click **Render / redraw surface**. The
dedicated preview shows the result. The backend recompiles the stored v1.0 source and
appends the supplied data as a separate `updateDataModel` operation. The
dedicated preview processes those operations inside its own A2UI provider,
independent from the chat's renderer state.

## Edit and render a snapshot JSON

To work directly with the surface currently rendered by the probe chat, use
**Edit a current surface snapshot** in the workspace. **Load current rendered
snapshot** reads the current A2UI renderer state and exports one complete
`createSurface` message containing the active component tree and data model. It
does not show the sequence of updates that produced that state. Edit the JSON
and click **Render edited snapshot** to inspect your changes in the separate
preview. The browser checks the operation envelope, supported v1.0 version,
single surface ID, and BasicCatalog identity. This path does not call a model,
send the JSON to the Agent API, or persist the edits.

Templates are local to this sandbox database; there is no user identity,
authorization, cross-version conversion, or production persistence layer. The
sandbox supports A2UI v1.0 and saves only v1.0 Express structures. Backend
validation and the web renderer reject operations from other protocol versions.
