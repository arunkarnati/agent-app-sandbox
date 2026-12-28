# Web App

## Role

Next.js dashboard, CopilotKit Runtime, agent and protocol probes, service
workbenches, standalone playground spaces, developer references, app
capabilities, and the Mermaid diagram catalog and viewer. Agent runs call the
Agent API through AG-UI.

## Setup and launch

Copy `.env.example` to `.env.local` and set `AGENT_URL`. Follow the root
[startup guide](../../README.md#start-the-app) for dependencies and launch steps.

Use the [web UI space selection guide](../../docs/web-space-selection.md) to
choose where a web workflow belongs. [`/probes`](/probes) isolates agent,
protocol, and
service integration workflows; [`/playgrounds`](/playgrounds) hosts standalone
interactive
previews that do not exercise an agent or service workflow. The A2UI playground
loads its v1.0 snapshot options from the repository's
`fixtures/a2ui/snapshots/` directory. Template flow examples live separately in
`fixtures/a2ui/template-flow-examples/`.
Connectors for live services at [`/integrations`](/integrations) follow the
[service workbench guide](../../docs/service-workbench.md).
Catalog-backed navigation also provides [`/diagrams`](/diagrams) and a direct
`/diagrams/<diagram-id>` route for each Mermaid diagram; documentation links
open the on-demand viewer in place.
