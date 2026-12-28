# A2UI request and rendering flows

## Contents

- [Direct summary card](#direct-summary-card-a2ui-v10)
- [A2UI Express](#a2ui-express-v10)
- [Express-to-update probe replay](#express-to-update-probe-replay)
- [A2UI Express follow-up edits](#a2ui-express-follow-up-edits-probe)
- [Direct AG-UI backend](#direct-ag-ui-backend)
- [Protocol boundary](#protocol-boundary)

The sandbox supports A2UI v1.0. Its runtime, backend tools, saved templates,
and renderers are configured for that version; other protocol versions are
rejected before they reach the renderer. See the
[probe session boundary](probe-authoring.md#reuse-the-shared-shell).

The direct summary tool and A2UI Express use the same request path: a
probe-scoped CopilotKit chat sends a run to the Next.js runtime, which routes
that probe's client agent and thread context to `demo_agent` through its
[`HttpAgent`](../apps/web/src/app/api/copilotkit/%5B%5B...slug%5D%5D/route.ts) and the
FastAPI AG-UI adapter. The adapter streams the Pydantic AI run back through the
runtime. The backend agent uses `google:gemini-3.5-flash-lite` through the
Google AI Studio API; model responses may ask it to call a backend tool.

## Direct summary card, A2UI v1.0

[`render_summary_surface`](../services/agent-api/src/agent_api/main.py) accepts
the card's title, summary, and status. It compiles a fixed A2UI Express source
template with those values into v1.0 operations using the sandbox BasicCatalog.
The model supplies the content; the backend owns the structure. CopilotKit's
A2UI middleware wraps the tool result's operations in an `a2ui-surface`
activity. The shared
[surface update hook](../apps/web/src/hooks/useGeneratedSurfaceUpdates.ts)
filters the activity by surface and catalog, then applies only v1.0 operations.

## A2UI Express v1.0

[`render_express_surface`](../services/agent-api/src/agent_api/main.py) accepts
model-authored A2UI Express syntax and compiles it into v1.0 operations. This
lets the model describe the component structure instead of filling a fixed
tool shape. Express's compact syntax can reduce model output tokens compared
with generating full A2UI wire JSON; see the
[A2UI inference formats guide](https://a2ui.org/concepts/inference-formats/).
The backend emits cumulative snapshots under one activity ID: first the
compiled structure, then the structure and data for progressive rendering. It
also returns the source and complete operations in the tool result. The
frontend filters snapshots to the probe's supported surface and catalog, then
passes accepted v1.0 operations unchanged to the A2UI provider. The provider
handles the v1.0 wire format, including inline components or data on
`createSurface`; the tool result remains available to the inspector.

The [A2UI v1.0 request and rendering flow](diagrams/a2ui-v1-0-flow.mmd)
shows summary compilation, Express snapshots, and rendering.

## Express-to-update probe replay

[`/probes/a2ui-express-update-adapter`](/probes/a2ui-express-update-adapter)
captures the latest Chat prompt and its
messages as one run. The **Run workspace** has separate **Replay** and
**Manage** modes. Manage saves the current run and supports importing,
exporting, and deleting this probe's saved runs. Saving records that run with
the probe ID in the existing browser-local replay library without starting
playback.
The shared replay controller supports both
probe-scoped runs and the global replay library: this probe lists only its own
saves, while [`/probes/a2ui-run-replay`](/probes/a2ui-run-replay) can browse
global saves and built-in
fixtures. In Replay mode, choosing a saved run loads its first recorded event;
the user starts playback explicitly with **Replay from start**. Previous,
next, pause, and event slider controls move through its messages, while the
rendered preview rebuilds from the activity prefix at the current event. The
controller publishes that prefix to the inspector as a read-only replay source.
Replay does not change the active CopilotKit messages or thread ID, and makes
no agent call. The active chat remains available as a separate session while a
saved run is selected.
The probe still uses a synthetic Label catalog and sandbox validator; it does
not verify production application behavior.

Saved runs live in IndexedDB for the current browser profile and site origin.
They are not uploaded or synced by the sandbox, and users of the same browser
profile can access them. Clearing site data removes them. Generic replay saves
are global to this local library; the Express adapter probe filters and saves
by its probe ID. See the
[probe run and replay diagram](diagrams/a2ui-express-update-adapter-probe.mmd).

## A2UI Express follow-up edits probe

[`/probes/a2ui-express-incremental`](/probes/a2ui-express-incremental)
is an experimental comparison against the complete-target path above. The SDK's
Express prompt generator supplies catalog and syntax rules. The browser creates
an empty surface shell; the model populates it on the first call and writes only
requested edits on later calls, all with `surface(update=true)`. The SDK
compiler emits `updateComponents` and
`updateDataModel` directly; the Agent API validates accepted history plus those
operations and emits them unchanged. This path does not reconstruct current
state to compute a target or run a backend diff. The SDK applies each prior
activity in order for validation. The browser renderer applies every activity
in the thread to one persistent surface.

The probe uses synthetic content, the sandbox BasicCatalog, and a sandbox
validator. It does not use production application code, catalog data, or
validation logic. Its purpose is to measure model-authored operations and
assess which production whole-page diff responsibilities might move to the
SDK. Remove this experiment after the comparison decision. See the
[incremental edit flow](diagrams/a2ui-express-incremental-probe.mmd) and the
[smoke scenario](agent-smoke-prompts.md#test-targeted-a2ui-express-follow-up-updates).

**Observed with SDK 0.14.1:** the initial page emitted component and data
updates; a data-only edit emitted one data update; adding a child emitted the
new component and updated parent; removing it updated only the parent. SDK
history validation passed across all four model calls. This result is specific
to the locked sandbox SDK; section ID/data remapping and production catalog and
renderer validation are not covered by this probe.

The template tool follows the same message paths and snapshot pattern. Its
nested designer generates Express source on a cache miss; a cache hit reuses
the compiled structure without another designer call. See the
[A2UI template flow](a2ui-template-flow.md) for the complete path and the
[model-generated sale-listing template prompt](agent-smoke-prompts.md#hydrate-an-a2ui-template-generated-by-the-model)
for the manual check.

## Direct AG-UI backend

The [`/probes/direct-ag-ui-backend`](/probes/direct-ag-ui-backend) probe
sends runs to a separately configured local AG-UI backend through the
`direct_ag_ui_backend` client agent. The CopilotKit
Runtime route dispatches that ID to an isolated runtime and its own `HttpAgent`,
configured by `AG_UI_BACKEND_URL`; it leaves the Agent API runtime routes
unchanged. The isolated runtime supplies the probe catalog and disables the
injected `render_a2ui` tool. The backend must emit `a2ui-surface` activities
directly in its AG-UI stream; a tool call or tool result containing A2UI
operations is not enough. Activity operations must use the probe's A2UI v1.0
catalog ID (`https://example.test/a2ui/catalogs/direct-ag-ui-backend/v1`) and
surface ID (`main-surface-id`). See the
[probe page](../apps/web/src/components/probes/DirectAgUiBackendProbe.tsx)
for connection setup and the
[runtime route](../apps/web/src/app/api/copilotkit/%5B%5B...slug%5D%5D/route.ts)
for dispatch configuration.

Its additional `VStack` (including string `gap`), `Heading`, and `Loading`
components support a backend-authored section scaffold, followed by streamed
fills and final review. This synthetic catalog does not establish compatibility
with a product catalog or renderer.

The root provider registers this probe's A2UI activity renderer by its client
agent ID. Its surface ID, catalog ID, and protocol version come from the
direct-backend configuration. If an update-only activity omits `createSurface`,
the renderer's explicit bootstrap configuration lets the shared update hook
prepend the matching surface declaration before applying the backend update.
The shared hook and activity filter receive their surface ID from the caller;
BasicCatalog, custom-catalog, and direct-backend renderers each supply their own
configuration.

## Protocol boundary

[`a2uiProtocol.ts`](../apps/web/src/lib/a2ui/a2uiProtocol.ts) maps the
supported v1.0 protocol to its catalog. The shared
[`a2uiActivityFilter.ts`](../apps/web/src/lib/a2ui/a2uiActivityFilter.ts)
rejects unsupported versions, malformed operations, and wrong catalogs before
rendering. The root CopilotKit provider and runtime both use v1.0 catalog
configuration. The payload inspector can display captured unsupported data as
read-only diagnostic content, but it is never passed to the renderer.

Saved-template persistence and its client response parser also accept only
v1.0 operations. Saved templates retain their v1.0 catalog identity and receive
separate hydration data when recompiled; see the
[persistence guide](a2ui-template-persistence.md).
