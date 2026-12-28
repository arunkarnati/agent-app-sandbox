# Adding a probe

Use [web-space-selection.md](web-space-selection.md) to decide whether
an experiment belongs in a probe, playground space, dashboard, or inspector
panel. A probe isolates an agent, protocol, or service integration workflow
with dedicated controls, fixtures, or verification. Keep a capability in an
existing probe when it uses the same interaction and only needs another
synthetic example.

Every probe route must also meet the sandbox's
[space-independence.md](space-independence.md):
its purpose, required services, workflow, and useful related links should be
clear on a direct visit.

Keep the helpful guidance on the probe page itself. State what the controls
show, which actions call an agent or backend, where saved data lives, and what
the sandbox result does not establish. Users should not need a separate doc to
understand a probe's basic workflow or limitations.

## Contents

- [Keep each probe removable](#keep-each-probe-removable)
- [Name probes by the task](#name-probes-by-the-task)
- [Reuse the shared shell](#reuse-the-shared-shell)
- [Place workspace and inspector content](#place-workspace-and-inspector-content)
- [Keep experiments easy to understand](#keep-experiments-easy-to-understand)

## Keep each probe removable

- Add the route at
  `apps/web/src/app/probes/(interactive)/<probe-name>/page.tsx` as a small
  entry point.
- Put the interactive page in a focused component under
  `apps/web/src/components/probes/`, named for its capability.
- Keep probe-specific state and frontend tools in that component so they are
  registered only while its route is mounted.
- Put backend behavior in a focused module under
  `services/agent-api/src/agent_api/`. Keep fixtures synthetic and local.
- Add one definition to `apps/web/src/lib/probes/probeCatalog.ts`; the probe
  index and shared navigation derive their links from this catalog.

## Name probes by the task

- Give each catalog entry a short user-facing title that says what someone can
  do, such as **Replay a thread**, **Human-in-the-loop approval**, or **Use a
  browser tool**. Keep implementation details and internal IDs out of the title.
- Write one short description that says what the user does and what they can
  inspect. Put prerequisites or behavior limits in `longDescription` or the
  page's Guidance tab.
- Add `keywords` for common task phrases and synonyms so the probe directory's
  search can find the entry. Include terms users might type, not just protocol
  names.
- Keep related actions together when they use the same session and service.
  Use focused tabs for distinct steps such as reusing, saving, and editing an
  A2UI template. Keep separate probes when the workflows need different agent
  context or independent evidence.
- When combining listed probes, keep the old route as a redirect and update
  smoke prompts, related-page links, and docs to use the canonical route.

## Reuse the shared shell

`apps/web/src/app/probes/(interactive)/layout.tsx` owns the shared CopilotKit
chat, navigation, synthetic-data notice, and inspector. Reuse these shared
components instead of recreating them inside a probe.

### Place workspace and inspector content

Use the [space-selection placement rules](web-space-selection.md#keep-ownership-boundaries)
to choose the owner before building a panel. For a probe, the main **Workspace**
tab owns the task: its inputs, actions, editing or conversion steps, and
task-specific results. Use `ProbeTabs` inside that workspace when the task has
distinct views; keep their labels explicit about what each view reads or saves.

The shared inspector is for compact, read-only context about the active agent,
run, replay, or generated output. Do not put a form, editor, full catalog
browser, multi-step developer tool, or workflow cache browser there. Put it in
the owning probe workspace or service workbench. Give a view one clear owner;
do not duplicate the same substantial workflow in both places.

Make visibility follow the data and task that justify a tab:

- `ProbeWorkspace` owns shared main-workspace tabs. Add a probe-specific tab
  there only when the probe catalog definition declares that capability: the
  shared A2UI catalog tab appears when `category` is `a2ui` or `a2uiCatalog` is
  explicitly enabled. Keep probe-specific workflow tabs inside their probe
  component.
- The inspector panel registry owns inspector visibility. Add probe-specific
  IDs to the panel definition so the shared `Inspector` omits that panel on
  every other probe. Do not render irrelevant panels as disabled or empty.
- Keep a panel global only when its content is meaningful across probes without
  requiring a particular probe's output. Cross-probe surface history is an
  example; an A2UI payload or subagent flow is not.
- Keep service-dependent tool implementation owned by its integration, but make
  it available in every relevant probe or playground when that improves the
  workflow. Reuse the same panel and behavior across those entry points; do not
  force users to leave the page or copy tool code to reach it. The Agent API
  workbench remains the canonical home for snapshot validation and
  decompilation, and A2UI workspaces can expose those tools in a shared tab.

Before considering the placement complete, inspect at least one probe that
should show each new tab and one unrelated probe that should not. Confirm the
tab is absent there, not merely disabled. Also confirm the feature remains
usable from a direct route visit and the shared chat/session behavior is
unchanged.

### Isolate each probe session

`ProbeSessionScope` gives each probe a local agent and thread and scopes replay
capture to that probe. Each probe has a distinct stable thread ID, and changing
probes remounts the local session scope. Shared components do not imply shared
chat history or inspector context.

- Most probes route to the runtime `demo_agent`.
- The Human-in-the-loop approval probe routes to the dedicated
  `human_approval_demo_agent`.
- The direct AG-UI backend probe uses the dedicated `direct_ag_ui_backend` runtime
  agent and `AG_UI_BACKEND_URL`. The Runtime route dispatches that agent
  through its isolated runtime.
- The AG-UI runtime boundary probe uses a dedicated runtime agent so its
  upstream stream capture works with the default thread and fresh-chat thread
  IDs.
- For server-side instrumentation, use a dedicated runtime agent to scope its
  capture wrapper to the probe. See the
  [main request paths](architecture.md#main-request-paths).
- The root provider registers A2UI activity renderers by client agent ID, so
  probe-specific surface and catalog behavior does not depend on the current
  URL.

On reload, the stable thread ID reconnects the probe to the same CopilotKit
thread. The default runtime keeps event history in process memory and replays it
to the client. This is separate from the browser-local IndexedDB replay-run
store. Runtime history is lost when the process restarts or the thread is
evicted. The runtime currently identifies callers as one local sandbox user;
this is demo behavior, not multi-user thread isolation.

Because `ProbeSessionScope` controls `threadId`, the shared chat's **Start fresh
chat** control rotates the current probe to a new thread ID and remembers it in
browser local storage for reloads. It does not delete the previous runtime
thread or any saved replay runs. **Rerun in new chat** appears as an icon button
beside each text user message. It uses the same fresh-thread control, waits for
the thread to connect, then sends the selected prompt through the chat
composer's existing submission callback. Earlier conversation messages are
excluded; rerun actions are disabled while the agent is running or not ready.

### Scope replay and inspection

The shared replay controller reads saved runs and publishes the selected
message prefix through a read-only replay source for the inspector and replay
preview. It never writes messages to the active CopilotKit agent or changes its
thread ID.

- Pass `probeId` to filter saved runs to one probe; omit it for the global
  replay library. Keep the scope visible in each probe's picker and explain
  that replay shows recorded messages without calling the agent.
- Replay probes should reuse `A2UIReplayCaptureControls` and
  `A2UIReplayPlaybackControls` from `apps/web/src/components/probes/` for the
  shared run picker, capture actions, playback buttons, and position slider.
- The global inspector's **Surface history** panel automatically captures each
  changed A2UI activity snapshot from the active probe thread and groups entries
  by thread and surface. This in-memory view clears on reload, survives
  navigation between probes, and does not replay or alter the rendered surface.

### Declare dependencies and smoke checks

Wrap each interactive probe's page content in `ProbeWorkspace` and pass its
catalog ID. `ProbeWorkspace` opens on the primary **Workspace** tab. Put
secondary setup details in its **Guidance** tab: set `serviceDependencies` for
required service status and launch controls, pass page-specific instructions
through `guidance`, and use its related-page links for adjacent workflows.
Keep the probe's main task in the workspace tab. A2UI probes also get a main
workspace **A2UI catalog** tab for catalog inspection and synthetic render
examples. Page-specific `ProbeTabs` inside the workspace can still separate
their primary workflow views.

The shared chat sidebar provides **Chat** and **Smoke checks** tabs for each
probe. Smoke prompts run through its scoped thread, then switch back to Chat so
the response is visible. Expected observations and manual actions remain
user-confirmed checkboxes, with progress preserved across tab switches. Keep the
global Smoke prompts inspector panel as the complete scenario index.

Prompt steps with structured criteria use **Run scenario in fresh thread**.
Each run rotates only that probe's thread, evaluates the captured tool calls
and activity updates, and shows evidence IDs with passed, failed, or not
evaluated results. Keep these machine checks separate from the manual
observations; do not treat them as a general correctness score.

### Keep the inspector isolated

The inspector owns panel selection through
`apps/web/src/components/inspector/panelRegistry.ts`. Give each panel a focused
component under `apps/web/src/components/inspector/panels/` and add one named
registry entry. Add a panel only when it exposes information needed to
understand or verify a flow, and scope probe-specific panels to probes that
produce the data they inspect. Move multi-step editing or exploration workflows
into the owning probe or service workbench instead of the shared inspector.

Keep the dependency direction one-way: inspector modules may import shared
application modules, but application and probe logic must not depend on
inspector panels, types, state, or helpers. The shared probe layout is the only
composition point that mounts the top-level `Inspector`. Keep that reference
isolated so the inspector can be removed without changing probe behavior.

## Keep experiments easy to understand

- Use generic fixture names and synthetic values. Do not copy product catalogs,
  business rules, service URLs, or credentials into the sandbox.
- Keep the smallest useful request and response path. Add storage, retries, or
  orchestration only when the experiment needs them to answer its question.
- Keep wire parsing and adapters near the frontend or backend boundary that owns
  them. Explain cross-layer behavior with a concise comment where the code alone
  does not make the reason clear.
- For independent page sections that compete for space, use
  `apps/web/src/components/shared/ProbeTabs.tsx` with concise labels such as
  Guidance or Replay. Put longer workflow guidance in its own tab to preserve
  room for the primary inspection panel. Keep the shared chat and Inspector in
  the probe shell.
- For stage-based verification flows, use
  `apps/web/src/components/shared/ProbeStagePanel.tsx`. Define each stage's
  label, hint, owner, and description with its probe. Reuse its accessible
  vertical tab navigation and panel rendering. Stage navigation is distinct
  from generic page-section tabs.
- Add copy-ready prompts and expected observations to
  `docs/agent-smoke-prompts.md`.
- Verify the visible result and inspector output in a browser. The web app's
  minimum supported viewport is 768 CSS pixels. For layout probes, check at
  768 CSS pixels and a wider viewport across each supported parent layout. For
  streaming, inspect the order of emitted updates. If backend state can outlive
  the page, reload the frontend and verify that a fresh client can resume from
  it.
- Treat sandbox results as evidence about the sandbox stack only. Verify any
  product catalog, authorization, protocol-version, or runtime compatibility in
  the product's own environment.
