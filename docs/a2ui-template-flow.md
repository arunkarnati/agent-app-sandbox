# A2UI template flow

The probe demonstrates two ways to reuse an A2UI Express template while
hydrating it with different records:

- **Model-generated:** the backend asks a nested model to generate Express
  source on a cache miss, then compiles and caches the structure.
- **Backend-authored:** the backend reads and compiles a maintained Express
  source file on a cache miss. The agent does not generate this source.

Both paths cache the reusable Express source and compiled structure, keep record
data out of the cache, and build fresh hydration data for each run. The two
templates use separate cache entries.

## Contents

- [Choose a template path](#choose-a-template-path)
- [Compare backend paths](#compare-the-two-backend-paths)
- [Request and rendering path](#request-and-rendering-path)
- [Try the flows](#try-the-flows)

The reusable [`A2UITemplateService`](../services/agent-api/src/agent_api/a2ui_template_service.py)
owns compilation, cache identity, and data hydration. Its versioned cache key
includes the target surface ID because compiled scaffold operations include
that ID. It receives the compiler and caller-selected surface ID; it does not
load listing artifacts or emit AG-UI activities. The
[`SaleListingTemplateAdapter`](../services/agent-api/src/agent_api/sale_listing_templates.py)
binds that service to the authored listing source, field contract, and source
labels. The agent app owns artifact lookup and activity emission. Listing
records are keyed by ID in the synthetic artifact and loaded separately from
the reusable template cache.

## Choose a template path

The outer model chooses a registered backend tool based on the user's request.
The agent instructions distinguish an explicitly requested backend-authored
template from a model-generated reusable template. The frontend registers both
tools only to render their compact chat rows; the backend registers and runs
them.

| User request                                                     | Backend tool               | Who supplies the Express source?                                                                                                |
|------------------------------------------------------------------|----------------------------|---------------------------------------------------------------------------------------------------------------------------------|
| Generate a named layout for flat fields, then reuse it with data | `render_cached_template`   | A nested model, on a cache miss                                                                                                 |
| Use the authored sale-listing layout with changing data          | `render_authored_template` | The packaged [authored sale-listing source](../services/agent-api/src/agent_api/templates/authored_sale_listing.a2ui) |

Both tools accept an artifact ID and record ID, then load and validate the
selected listing from the packaged synthetic
[`sample_sale_listings.json`](../packages/listing-data/src/listing_data/artifacts/sample_sale_listings.json)
artifact. The records are `LISTING-1` and `LISTING-2`; both provide the same flat
fields to the templates. The template hydration probe loads available record IDs
and titles from `GET /artifacts/{artifact_id}/records`; the selector does not
duplicate fixture data in the frontend. The generated path also accepts a stable template key
and short layout description. Its cache identity includes the normalized
description, field names, and target surface ID, but excludes field values. On
a miss, the nested designer receives only the description and required data
paths; it never receives record values. If generated source fails compilation
or binding checks, the service passes the validation error back for one bounded
repair attempt. Authored source has no model retry. The authored path uses the
maintained sale-listing layout. Both paths compile or reuse only the scaffold,
then send the selected
record values and source label in fresh `updateDataModel` data. Artifact
provenance is returned with the current run for the Template cache inspector;
record values are not included in the backend cache inventory. Template keys
normalize runs of hyphens and underscores to one hyphen so harmless formatting
differences reuse the same cache entry.

The model-generated path demonstrates request-shaped structure generation and
cache reuse across different records from the same shared artifact. The
authored path demonstrates a developer-maintained layout with the same data
hydration boundary. Both use allowlisted records from a synthetic JSON fixture;
tools do not accept arbitrary file paths or user-supplied listing values. These
model-generated and backend-authored cache entries are process-local and
do not persist across backend restarts. The **Reuse from process cache** tab of
the [A2UI template cache probe](/probes/a2ui-template-cache) demonstrates those
entries. Its **Save reusable structure** tab stores an already-rendered
surface's reusable structure in the local database; hydration data stays
separate and the saved structure persists across backend restarts.

## Compare the two backend paths

Both tools share the cache and hydration behavior. They differ only in how the
Express source enters the compiler:

The callout boxes map key steps to their implementation symbols. Their dotted
edges are annotations, not additional runtime flow.

The [generated and backend-authored template flow](diagrams/a2ui-template-generation.mmd)
maps both paths to their implementation symbols.

Each template has its own versioned cache key. The Template cache inspector
lists every compiled structure currently held by the backend with its source
type, key, component IDs, required paths, source availability, cache hits and
misses, and compiler/designer invocation counts. It also shows the latest run's
cache status and fresh hydration data. The inventory excludes source text and
hydrated values; the Express Source panel displays the cached reusable source
on both misses and hits. The backend exposes the inventory at
`/debug/template-cache`, which the frontend proxies through
[`template-cache/route.ts`](../apps/web/src/app/api/inspector/template-cache/route.ts).
Restarting the backend clears both in-memory caches.

The authored path's checked-in [v1.0 sale-listing payload](../fixtures/a2ui/template-flow-examples/authored-sale-listing-v1.0.json)
captures the source, sample hydration values, and exact compiled operations used
by a regression test. It provides a stable comparison point when inspecting
compiler or protocol changes.

## Request and rendering path

The backend tools emit cumulative scaffold and hydration snapshots under one
activity ID. The tool result carries source and cache diagnostics, while the
activity is the sole transport for rendered operations; this avoids a second
surface from adapter parsing. The chat renderer shows only the latest snapshot
for each activity; the preview applies both stages in order. The frontend's
[`useRenderTool` registrations](../apps/web/src/components/probes/TemplateHydrationProbe.tsx)
only control the compact chat rows; they do not register or execute backend
tools.

The [template request and rendering flow](diagrams/a2ui-template-runtime.mmd)
shows the shared run and snapshot path.

The [`useGeneratedSurfaceUpdates` hook](../apps/web/src/hooks/useGeneratedSurfaceUpdates.ts)
applies the activity snapshots to the
[`GeneratedSurfacePreview`](../apps/web/src/components/GeneratedSurfacePreview.tsx).
The [Template cache inspector](../apps/web/src/components/inspector/panels/TemplateCachePanel.tsx)
reads the latest template tool result; it does not drive surface rendering.

## Try the flows

Use the [model-generated template
prompts](agent-smoke-prompts.md#hydrate-an-a2ui-template-generated-by-the-model) to
verify that two records from the backend artifact share one generated
structure while each run hydrates the selected listing values. Use the
[backend-authored template
prompts](agent-smoke-prompts.md#hydrate-an-a2ui-template-authored-by-the-backend)
to verify the same artifact-backed hydration against the maintained source,
with one compilation and no nested designer calls.

For the broader request and transport path, see
[A2UI request and rendering flows](a2ui-flow.md).

Saved-template persistence has a separate [guide](a2ui-template-persistence.md)
because it owns local storage and rehydration rather than process-local
generation and cache behavior.
