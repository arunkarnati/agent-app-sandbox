# Agent Stack Sandbox architecture

This guide describes the sandbox's runtime boundaries and request paths. The
[app and service map](../diagrams/app-service-map.mmd) shows process connections
and local launch paths; the root [README](../README.md) owns setup and service
lifecycle instructions.

## At a glance

| Component | Responsibility |
|---|---|
| [Web app](../apps/web/README.md) | Dashboard, probes, workbenches, playgrounds, references, and CopilotKit Runtime. |
| [Agent API](../services/agent-api/README.md) | Gemini inference, Pydantic AI agents, tools, skills, subagents, and A2UI output. |
| [Agent Tools MCP](../services/agent-tools-mcp/README.md) | MCP server, Streamable HTTP transport, and MCP tool registration. |
| [Listing data](../packages/listing-data/README.md) | Validated synthetic listing contract and shared fixture. |

The sandbox uses generic synthetic data. Profiles for connected services,
business-specific queries, credentials, and captured responses stay in ignored
local configuration; see the [tracking boundary](service-workbench.md#tracking-boundary).

## Main request paths

- **Browser agent run:** Probe chat → CopilotKit Runtime in Next.js → Agent API
  over AG-UI → Pydantic AI agent and tools → AG-UI events back through the
  Runtime to the browser. Most probes use `demo_agent`; dedicated probes select
  their own runtime agent.
- **Direct AG-UI backend probe:** The Runtime dispatches `direct_ag_ui_backend` to
  a separate local AG-UI backend. This route uses an isolated Runtime and
  leaves the Agent API route unchanged.
- **MCP tool call:** An MCP host connects to Agent Tools MCP. Local listing
  tools run there; `run_agent` forwards the request to the Agent API over AG-UI
  and returns the agent result to the host.
- **Dashboard MCP probe:** A Next.js Route Handler owns the MCP client and
  calls Agent Tools MCP. The browser does not connect directly to the MCP
  server.
- **MCP Apps probe:** CopilotKit Runtime gives the dedicated agent a
  request-scoped frontend tool. MCP Apps middleware calls Agent Tools MCP and
  serves the returned `ui://` resource to a sandboxed iframe.

The [Agent API run flow](../diagrams/agent-api-run-flow.mmd) shows agent
execution and tool calls; the MCP service guide links to its
[client/server flow](../services/agent-tools-mcp/diagrams/client-server-flow.mmd).
The [A2UI flow guide](a2ui-flow.md) owns protocol and renderer behavior.

## Local observability

OpenTelemetry is opt-in per process. Jaeger receives service spans; the Agent
API can also export to LangSmith. The [local observability guide](local-observability.md)
covers setup, trace names, and verification. W3C Trace Context links MCP and
Agent API spans; the Next.js MCP client does not propagate a parent context.

## Choose a web space

Use the [web space selection guide](web-space-selection.md) to choose between
dashboard, probe, integration, reference, playground, and inspector workflows.
Use [space independence guidance](space-independence.md) for page behavior and
isolation requirements.
