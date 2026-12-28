# Agent Stack Sandbox

Local learning and development sandbox for exploring how web apps, agents,
protocols, and services work together. It uses Next.js, CopilotKit, AG-UI,
FastAPI, and Pydantic AI. Examples use generic synthetic data; the optional
service workbenches can connect to explicitly configured development services
through local-only profiles.
Keep tracked code, docs, checks, tests, prompts, and fixtures generic and
synthetic. Keep app configuration and profiles in ignored app-owned `.local/`.
Put ad hoc business-specific checks, experiments, test scripts and inputs,
prompts, and captured results in ignored repository-root `scratch/`. See the
[contributing guide](CONTRIBUTING.md) for details.

See the [architecture guide](docs/architecture.md) to understand how the web
app, Agent API, MCP server, and protocols fit together; the [sandbox
glossary](docs/glossary.md) defines shared terms. Use the [web UI space
selection guide](docs/web-space-selection.md) to choose between the dashboard,
probes, integrations, references, playground spaces, and inspector panels.

The web UI targets viewport widths of 768 CSS pixels and wider; smaller widths
are unsupported for now.

## Contents

- [Prerequisites](#prerequisites)
- [Setup](#setup)
- [New here? Start here](#new-here-start-here)
- [Configure the model](#configure-the-model)
- [Start the app](#start-the-app)
- [Service lifetimes and shutdown](#service-lifetimes-and-shutdown)
- [Global navigation](#global-navigation)
- [Service workbench](#service-workbench)
- [Optional local observability](#optional-local-observability)
- [Local configuration](#local-configuration)
- [Probe workflows](#probe-workflows)
- [Playground spaces](#playground-spaces)
- [References](#references)
- [Diagrams](#diagrams)
- [Agent evaluation learning](#agent-evaluation-learning)
- [HTTP smoke fixtures](#http-smoke-fixtures)
- [Code quality](#code-quality)
- [App and service map](#app-and-service-map)

## Prerequisites

| Component       | Requirement                                                                                                                                        |
|-----------------|----------------------------------------------------------------------------------------------------------------------------------------------------|
| Task commands   | `make`; run targets from the repository root.                                                                                                      |
| Web app         | Node.js 22+ and pnpm 11.3.0 (`apps/web/package.json`; [pnpm installation](https://pnpm.io/installation)).                                          |
| Python services | [`uv`](https://docs.astral.sh/uv/getting-started/installation/) 0.13.7 or newer; Agent API and MCP use Python 3.14, installed by `uv` when needed. |
| Model calls     | Google AI Studio API key for Gemini API inference; configure it in `services/agent-api/.env`.                                                      |
| Host OS         | macOS or Linux for the full sandbox workflow. Dashboard-managed service controls are not supported on native Windows.                              |

## Setup

From the repository root:

```sh
make setup
```

This installs locked dependencies for the web app, both Python services, and
the shared listing-data package. It also creates missing local env files from
their `.env.example` files, preserving existing files.

The apps and services run as host processes; this repository does not include a
Dockerfile or Dev Container. Check the
[team handoff criteria](docs/public-release-checklist.md#team-handoff) before
sharing a clean checkout.

Run `make` to list the available targets. The root [Makefile](Makefile) owns
the commands; launch targets run in the foreground, so use separate terminals
for services or start the Python services from the dashboard.

## New here? Start here

1. Run [`make setup`](#setup) from the repository root.
2. To run agent-backed probes, set `GOOGLE_API_KEY` in
   `services/agent-api/.env` before starting the Agent API. You can still open
   the dashboard, references, and local playgrounds without a model key.
3. Run [`make web`](#web-app-and-dashboard) and open
   [http://127.0.0.1:3000](http://127.0.0.1:3000).
4. Use **Browse** in the header or the homepage workspace cards to choose a
   task. Start required services from the dashboard or from a workspace's
   **Required services** panel.

Quick choice: use **Probes** to exercise an agent or protocol, **Integrations**
to connect to a configured service, **Playgrounds** to explore local previews,
**References** to read specs and project guides, and **Diagrams** to see how the
parts connect. The [glossary](docs/glossary.md) defines each workspace type.

## Configure the model

Set `GOOGLE_API_KEY` in `services/agent-api/.env`. The Agent API uses
`gemini-3.5-flash-lite`; quotas, pricing, and data-use terms depend on the API
project's tier ([current details](https://ai.google.dev/gemini-api/docs/pricing)).
Use generic, synthetic, nonconfidential prompts.

The web app and Agent API start without a key. Agent API health checks work;
agent requests return `503` until a key is configured. Restart the service
after changing `.env`.

## Start the app

### Web app and dashboard

`make setup` creates `apps/web/.env.local` from the example. Its `AGENT_URL`
setting is required by the CopilotKit runtime proxy and inspector routes;
they fail with an explicit error if it is missing.

From the repository root:

```sh
make web
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) for the dashboard.

- Shows service status, health/readiness, endpoints, tool inventories, shared
  components, and runtime connections. Use **Browse** or **Search** in the
  global header to open workspace pages.
- **Open service guide** opens the allowlisted rendered README in a new tab.
- Agent API readiness checks key configuration only; they do not contact
  Gemini or validate the key.
- Start/Stop manages only Agent API, MCP, MCP Inspector, and optional Jaeger
  processes started through the sandbox's shared service controls. Probes and
  local integration pages expose their required services and the same controls
  directly. Launching Inspector starts MCP when needed. The dashboard itself
  uses the command above.
- See [service lifetimes and shutdown](#service-lifetimes-and-shutdown) for
  which processes survive a web restart and how to stop them.
- The [`/playgrounds`](/playgrounds) page opens the A2UI Preview Lab, with
  Express editor, snapshot, and streaming modes.
- **Browse** opens every workspace and direct page. **Search** filters pages,
  services, and service commands.
- References and project guides live under [`/references`](/references); use
  **Protocol Explorer** at [`/references/protocols`](/references/protocols) for
  protocol examples or **Browser storage** at
  [`/references/browser-storage`](/references/browser-storage) to see what the
  app stores in the browser.
- Integrations live under [`/integrations`](/integrations); see the
  [service workbench guide](docs/service-workbench.md).

### Agent API service

Start the Agent API from its dashboard card or a workspace's **Required
services** panel. To launch it from a separate terminal at the repository root,
run:

```sh
make agent-api
```

Check process health at
[http://127.0.0.1:8003/healthz](http://127.0.0.1:8003/healthz). Agent requests
need a configured model key; the `/readyz` response reports configuration but
does not test model connectivity.

### Agent Tools MCP service (manual launch)

Start MCP from its dashboard card or, in a separate terminal at the repository
root, run:

```sh
make mcp
```

It listens at [http://127.0.0.1:8000/mcp](http://127.0.0.1:8000/mcp) and loads
`services/agent-tools-mcp/.env`. See the [MCP service
guide](services/agent-tools-mcp/README.md) for client setup and smoke checks.

## Service lifetimes and shutdown

For services started through the sandbox's shared controls on macOS/Linux:

| Service         | Lifetime       | When the web app restarts                            | How to stop it                                                                                                                |
|-----------------|----------------|------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------|
| Agent API       | Persistent     | Keeps running; the new web process recovers control. | **Stop** on the [dashboard](/), a probe's **Required services** panel, or the [Agent API workbench](/integrations/agent-api). |
| Agent Tools MCP | Persistent     | Keeps running for connected MCP clients.             | **Stop** on the [dashboard](/) or an MCP probe's **Required services** panel.                                                 |
| Jaeger          | Persistent     | Keeps running with its in-memory traces.             | **Stop** on the [dashboard](/) or [traces page](/integrations/traces); stopping it clears traces.                             |
| MCP Inspector   | Session-scoped | Stops when the owning web process exits.             | **Stop** on its [dashboard card](/#service-mcp-inspector), or stop the web app.                                               |

Session-scoped refers to the **web server process**, not a browser tab or chat
session. Closing a page does not stop a service. Stopping sandbox-launched MCP
Inspector does not stop Agent Tools MCP; launching Inspector starts MCP if
needed, but their lifetimes are separate. Stopped services do not automatically
start when the web app starts.

To shut down the whole sandbox, use the service **Stop** buttons while the web
app is running, then stop the web app with **Ctrl+C** in its terminal. If the
web app is already stopped, run `make web` to regain the controls for persistent
services. Jaeger's **Clear all traces** action is a confirmed reset that stops
and restarts Jaeger, clearing traces across all services; see
[local observability](docs/local-observability.md#clear-traces-and-start-fresh).

Processes launched from a terminal instead of the shared controls appear as
**Running externally**. Stop them with **Ctrl+C** in their launching terminal;
the sandbox does not adopt them.

Persistent process metadata and output logs live in ignored
`apps/web/.local/services/<service-id>/` directories; removing metadata does
not stop a process. Python launchers still load their service-owned env files:
after changing one, stop and start that service, rather than only restarting
the web app.

## Global navigation

The compact app header stays available across pages and links to the dashboard.
Choose **Browse** to see each workspace type and expand it to open any listed
page directly. Choose **Search**, or press `⌘K` / `Ctrl+K`, to filter every
workspace, project guide, service, and service command. Press `⌘\\` / `Ctrl+\\`,
or choose **Shortcuts**, for global shortcuts and contextual keyboard
navigation. The browse and search entries share one navigation catalog built
from the catalogs that own those pages.

## Service workbench

An integration is a workbench for connecting to a configured development
service and inspecting bounded actions. Open [`/integrations`](/integrations) to
choose one. Keep
business-specific
configuration in ignored local files; see the [tracking
boundary](docs/service-workbench.md#tracking-boundary). Follow the [connector
authoring guide](docs/integrations/connector-authoring.md) to add another
service. See the [agent runtime guide](docs/integrations/agent-runtime.md) for
local DEV configuration and run behavior.

## Optional local observability

Use the [local observability guide](docs/local-observability.md) to configure
Jaeger and verify browser or MCP traces. Search existing spans in the sandbox
at [`/integrations/traces`](/integrations/traces); enable optional content capture
in the Agent API to inspect each model call's generated text and tool arguments.

## Local configuration

Open the development-only [`/configuration`](/configuration) page to inspect
allowlisted values loaded by each local process. Credential values are never
returned; see the [configuration guide](docs/local-configuration.md) for the
allowlist and removal points.

## Probe workflows

Probes are focused experiments that run an agent, protocol, or tool workflow
and expose its results for inspection. Open [`/probes`](/probes) for the current
list. Each probe page explains its required services and expected behavior. Use the
[smoke-prompt guide](docs/agent-smoke-prompts.md) for copy-ready scenarios and
expected observations. The [human-in-the-loop guide](docs/human-in-the-loop.md)
describes the approval pattern demonstrated by its probe.

## Playground spaces

Open the [`A2UI Preview Lab`](/playgrounds/a2ui-lab) for local A2UI modes:
**Express editor**, **Snapshots**, and **Streaming**. Snapshot fixtures are
discovered from [`fixtures/a2ui/snapshots/`](fixtures/a2ui/snapshots/) and
render the selected v1.0 surface with its messages. The separate
[`fixtures/a2ui/template-flow-examples/`](fixtures/a2ui/template-flow-examples/)
directory contains captured output from the A2UI Express template flow; it is
not a snapshot playground template directory. See the
[snapshot fixture guide](fixtures/a2ui/README.md) and
[A2UI template flow guide](docs/a2ui-template-flow.md) for the distinction.
The three modes use local data and do not call the Agent API or model.

## References

Open [`/references`](/references) for interactive references and project guides.
The Protocol Explorer at
[`/references/protocols`](/references/protocols) shows AG-UI, A2UI, MCP, and SSE
sample snapshots, searches versioned AG-UI and A2UI JSON Schemas, and provides
synthetic stream demonstrations. The Browser storage reference at
[`/references/browser-storage`](/references/browser-storage) inventories
registered browser-persisted state. The directory also links guides such as the
[A2UI flow guide](docs/a2ui-flow.md) and the [glossary](docs/glossary.md).

Reusable app capabilities are documented beside their owning reference or
entry point. They are separate from endpoint-backed runtime services.

## Diagrams

Open [`/diagrams`](/diagrams) to browse the project diagrams. Each diagram has
its own
`/diagrams/<diagram-id>` URL, which opens the viewer. Documentation links to a
diagram open the same viewer without leaving the page.

See [agent smoke prompts](docs/agent-smoke-prompts.md) for prompts and expected
behavior, and [probe authoring guidance](docs/probe-authoring.md) when adding a
probe.

## Agent evaluation learning

The [evaluation guide](docs/agent-evaluations.md) explains eval concepts and
shows one opt-in, model-backed example. It is an educational exercise, not a
product quality gate.

## HTTP smoke fixtures

Shareable `.http` requests live under [`fixtures/requests/`](fixtures/requests/).
Run only reviewed requests against their intended service and environment; keep
credentials and captured responses local.

## Code quality

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution and coding guidelines.
From the repository root, run:

```sh
make check
```

This runs web lint, type checking, and formatting checks, followed by Ruff
lint/format checks and unit tests for the Agent API, listing-data package, and
MCP service.

## App and service map

The [app and service map](diagrams/app-service-map.mmd) shows runtime
connections and local launch paths. Dashed arrows are dashboard and developer
launch actions; solid arrows are runtime communication. For the roles and
capabilities of each app, service, and shared package, see the
[architecture guide](docs/architecture.md); the [glossary](docs/glossary.md)
defines the app, API, and service boundaries.

No external database or hosted CopilotKit Intelligence service is required for
this local setup. The template-persistence probe uses an ignored local SQLite
database; agent conversation persistence is not configured.
