# Web UI space selection

Use this guide to choose where a new browser workflow belongs. Keep one clear
owner for each experience: dashboard for app operations, probes for focused
agent workflows, integrations for live service workbenches, references for
specifications and implementation references, playground spaces for standalone
interactive exploration, and inspector panels for run context and diagnostics.

## Contents

- [Choose the space](#choose-the-space)
- [Classify hybrid workflows](#classify-hybrid-workflows)
- [Keep ownership boundaries](#keep-ownership-boundaries)
- [Current route map](#current-route-map)

## Choose the space

The [web spaces diagram](../diagrams/web-spaces.mmd) shows how the route types
and their shared structures fit together.

| Space                                             | Create or extend it when                                                                                                                                                   | It owns                                                                                      |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Dashboard ([`/`](/))                              | The user needs an app-level overview, service status, launch controls, or architecture context.                                                                            | Service cards, readiness, process controls, and architecture overview.                       |
| Probe (`/probes/<probe-name>`)                    | The workflow exercises a sandbox agent/protocol capability in its own session and inspector context.                                                                       | Probe-specific interaction and evidence, composed with shared chat and inspector components. |
| Integration ([`/integrations`](/integrations))    | The user connects to a configured live service and inspects its responses or runs bounded service-specific actions.                                                        | Server-side connection adapters, local profile handling, and service response inspection.    |
| Reference ([`/references`](/references))          | The user needs to browse searchable, versioned specifications or other implementation references without running a workflow.                                               | Reference catalogs, local specification snapshots, and explanatory examples.                 |
| Playground space ([`/playgrounds`](/playgrounds)) | The user needs a standalone UI preview or client-side interaction over local fixtures. A deterministic local compiler may support preview generation without an agent run. | Interactive preview behavior and local fixture selection.                                    |
| Inspector panel                                   | The information explains or verifies shared agent/run state.                                                                                                               | A focused diagnostic view over current agent, run, replay, or shared state.                  |

Use the following order when the choice is unclear:

1. App operations, process health, and top-level navigation belong on the
   dashboard.
2. A focused sandbox agent or protocol experiment that uses the shared probe
   interaction belongs in a probe.
3. A workbench connecting to a configured service with its own credentials,
   run/session state, or response stream belongs in integrations.
4. A searchable, mostly read-only specification or implementation reference
   belongs in references.
5. A direct preview or client-side interaction driven by local fixtures belongs
   in a playground space.
6. Shared state and diagnostics belong in the inspector. Multi-step developer
   utilities belong in the workspace that owns their service or protocol.

If a capability only needs another example and uses the same interaction, add
that example to its existing space instead of creating another one.

Once the owning space is clear, apply the
[space and page independence guidance](space-independence.md)
so a direct visit explains the page's purpose, requirements, workflow, and
useful next links without depending on other page context.

## Classify hybrid workflows

Some workflows combine local fixtures or saved data with a live agent or
service. Classify them by the primary user task and the runtime context that
task requires, not by where every piece of data is stored:

- Use a probe when live agent, protocol, or service context is part of the
  workflow's core interaction, even if the user also replays or edits local
  data.
- Use a playground when the core interaction is a standalone preview or local
  data workflow and any live context is incidental or unnecessary.
- A playground may use a local compile-only implementation when compilation
  exists only to produce its preview and does not run a model, create agent
  context, or manage a service connection.

For example, A2UI run replay stores and replays runs from local fixtures or
browser storage, but it also captures the current agent thread and exposes
playback state to the shared inspector. Keep it as a probe because those live
agent and inspector connections are part of the feature's workflow. If a future
replay tool only imports and previews files without those connections, it fits
the playground space.

## Keep ownership boundaries

- The root layout and owning catalogs build global navigation; the dashboard
  owns app-wide status and process controls. Reuse those controls wherever a
  page needs a local service.
- Probes own agent and protocol interactions; follow the
  [probe authoring guide](probe-authoring.md) for session isolation and shared
  UI. Integrations own service connectors; follow the
  [service workbench guide](service-workbench.md) for connector boundaries.
- The A2UI Preview Lab owns standalone local previews and fixture selection.
  References own searchable specifications and examples. Document reusable
  in-process app capabilities with their owning reference or entry point;
  endpoint-backed services stay in the runtime service catalog.
- Keep the main workspace responsible for the task the user came to do:
  choosing inputs, running actions, editing or converting data, and reviewing
  task-specific results. Put substantial tools and multi-step workflows there,
  in the owning probe or service workbench.
- A service integration can own a reusable workflow implementation while
  relevant probes and playgrounds mount that same component in context. Keep
  access local when it helps users inspect or act on the current output; do not
  require a separate route solely to preserve a service boundary.
- Use the inspector for compact, read-only context that helps explain the
  active agent, run, replay, or generated output. If a view has its own inputs,
  actions, multi-step flow, or needs room to browse results, it is a workspace
  feature instead of an inspector panel.
- Scope probe-specific inspector entries at the registry using their owning
  probe IDs. A panel being reusable does not make its tab globally relevant.
  Keep visibility metadata in the registry and let the shared inspector filter
  it; do not recreate inspector selection or scope logic in each probe.
- Do not show the same substantial workflow in both workspace and inspector.
  A small status summary can link or point to its owning workspace, but the
  editor, browser, validation form, or cache workflow has one clear home.
- Inspector panels provide shared diagnostics and must not become dependencies
  of application or probe behavior.
- Keep fixtures and prompts with the workflow that uses them. The root README
  owns setup and launch instructions; this guide owns the space-selection rule.

### Placement examples

| Experience                                                                                             | Owner                                          | Visibility                                                                                                           |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Full A2UI catalog browser and synthetic component examples                                             | Main workspace of A2UI probes                  | Add the shared **A2UI catalog** tab only to probes whose catalog entry declares A2UI support.                        |
| Template process-cache and saved-template workflows, including cache details                           | Main workspace tabs of the A2UI template probe | Keep both workflows on that probe's session; label which data is process-cached and which is saved.                  |
| Snapshot validation, decompilation, and other multi-step developer tools that call the local Agent API | Agent API integration workbench                | Keep one implementation owned by the Agent API integration, and expose the shared tool panel in every A2UI workspace that benefits from it. |
| Agent state, run status, emitted A2UI payload, Express source, or subagent flow                        | Inspector                                      | Show only in probes that produce the relevant data; omit unrelated tabs instead of showing disabled or empty panels. |
| Cross-probe surface history or other genuinely global diagnostics                                      | Shared inspector                               | Keep available across probes only when the view remains useful without probe-specific data.                          |

## Current route map

- [`/`](/) — service dashboard.
- [`/probes`](/probes) — index of available integration probes.
- `/probes/<probe-name>` — agent, protocol, or service integration workflows
  using shared chat and inspector components with probe-scoped session context.
- [`/playgrounds`](/playgrounds) — index of standalone interactive previews.
- [`/playgrounds/a2ui-lab`](/playgrounds/a2ui-lab) — local Express editor,
  fixture snapshot, and streaming modes. Snapshot options load from
  `fixtures/a2ui/snapshots/`; compiled template flow examples live in
  `fixtures/a2ui/template-flow-examples/`. All modes use local data and do not
  call the Agent API.
- [`/references`](/references) — index of developer references.
- `/docs/<document-path>` — allowlisted project guides and implementation docs,
  also listed from the references directory.
- [`/references/protocols`](/references/protocols) — Protocol Explorer for
  AG-UI, A2UI, MCP, and SSE sample snapshots, versioned AG-UI and A2UI schemas,
  and synthetic stream demonstrations.
- [`/references/browser-storage`](/references/browser-storage) — inventory of
  registered browser-persisted
  app state and its local or tab-session scope.
- [`/diagrams`](/diagrams) — catalog of project Mermaid diagrams.
- `/diagrams/<diagram-id>` — directly addressable diagram page that opens the
  on-demand viewer; documentation links can open the same viewer in place.
- [`/integrations`](/integrations) — service workbench directory; each
  registered connector
  opens at `/integrations/<namespace>`. The `agent-api` connector inspects the
  local backend, offers A2UI snapshot tools and a fixed synthetic verification
  run; `agent-runtime`
  uses a local server-side DEV profile and bounded skill runs; `traces` searches
  existing Jaeger traces without capturing payloads or creating runs.
- `/service-guides/<service-id>` — allowlisted service README rendered from the
  service guide catalog.

The inspector is available in the dashboard and probe shell as a shared
diagnostic surface; it is not a separate route.
