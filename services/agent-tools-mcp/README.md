# Agent Tools MCP

## Contents

- [Role and endpoint](#role-and-endpoint)
- [Configure and launch](#configure-and-launch)
- [Connect clients](#connect-clients)
- [Verify](#verify)
- [Optional OpenTelemetry traces](#optional-opentelemetry-traces)
- [Ownership and tools](#ownership-and-tools)

## Role and endpoint

Standalone Streamable HTTP MCP server. Codex is an MCP host whose client
connects to this service; other local clients can share the same process. The
service owns MCP lifecycle, transport, composition, and tool registration. It
provides read-only synthetic listing tools and `run_agent`, which calls the
Agent API and returns text plus an A2UI summary. It does not host the agent or
render A2UI. See the [architecture guide](../../docs/architecture.md).

| Purpose                   | Address                         |
|---------------------------|---------------------------------|
| MCP                       | [http://127.0.0.1:8000/mcp](http://127.0.0.1:8000/mcp) |
| Health and tool inventory | [http://127.0.0.1:8000/healthz](http://127.0.0.1:8000/healthz) |

The server binds to loopback; clients connect to the running process and do not
launch it. It also exposes one synthetic MCP App for the isolated
[/probes/mcp-apps](/probes/mcp-apps) CopilotKit probe. The widget loads the
MCP Apps browser bridge `@modelcontextprotocol/ext-apps@1.7.5` from esm.sh;
the browser needs network access for that package. The tool and resource are
synthetic: `show_synthetic_status` returns the fixed `SAMPLE-1` record and one
of two statuses without reading or writing external data. Tool calls and
sample data stay on the local MCP server. The initial stdio prototype was
replaced. See the
[client/server flow](diagrams/client-server-flow.mmd).

## Configure and launch

From `services/agent-tools-mcp/`, create the service-owned environment file:

```sh
cp .env.example .env
```

It configures `AGENT_API_URL` and optional tracing; it contains no secrets. The
dashboard and terminal workflow use `run-service.sh`, which clears inherited
MCP and OpenTelemetry settings before loading `.env`. If missing, the launcher
prints the setup command.

- **Sandbox controls:** Start MCP from the [dashboard](/) or an MCP probe's
  **Required services** panel. Launching Inspector from its dashboard card
  starts MCP when needed and opens [MCP Inspector](http://127.0.0.1:6274).
  [`/probes/mcp-tools`](/probes/mcp-tools) discovers schemas and makes direct
  calls.
- **Terminal:** Run `make mcp` from the repository root. Stop it with
  **Ctrl+C**.

The service listens until stopped. `run_agent` requires the Agent API at
`AGENT_API_URL` (default `http://127.0.0.1:8003/`) and its `GOOGLE_API_KEY`.
Change the URL in this service's `.env`. `run_agent` returns final text and an
A2UI summary, but does not render it.

Sandbox-launched MCP survives web restarts on macOS/Linux; stop it explicitly
from its **Required services** panel or dashboard card. Sandbox-launched MCP
Inspector stops with the web process and does not stop MCP.
See [service lifetimes and shutdown](../../README.md#service-lifetimes-and-shutdown)
for the shared lifecycle and process-ownership rules.

## Connect clients

Use [http://127.0.0.1:8000/mcp](http://127.0.0.1:8000/mcp) in each MCP client.

Codex CLI:

```sh
codex mcp add agent-tools --url http://127.0.0.1:8000/mcp
```

Cursor `mcp.json`:

```json
{
  "mcpServers": {
    "agent-tools": {
      "url": "http://127.0.0.1:8000/mcp"
    }
  }
}
```

Other local clients can use the same URL if they support Streamable HTTP.
Loopback binding prevents access from other machines and hosted agents.

The sandbox's Next.js MCP tools probe automatically negotiates the protocol
version. It selects the modern `2026-07-28` flow with this MCP v2 server and can
fall back to the legacy `initialize` handshake when connecting to an older
server. Other clients choose their own negotiation behavior; see the MCP SDK's
[protocol version guide](https://ts.sdk.modelcontextprotocol.io/v2/protocol-versions).

## Verify

- **Postman CLI:** The tracked collection checks identity, tool schemas, and a
  synthetic listing lookup. Postman CLI is required; the direct command is
  below.
- **MCP Inspector:** For manual startup, run
  `npx @modelcontextprotocol/inspector` and connect to
  [the local MCP endpoint](http://127.0.0.1:8000/mcp).

Equivalent Postman command from this directory:

```sh
postman collection run "postman/collections/agent-tools-mcp-http" --no-report-events
```

Unit tests cover listing enumeration and unknown-ID errors.

## Optional OpenTelemetry traces

Set `OBSERVABILITY_ENABLED=true` in `.env`; `OTEL_EXPORTER_OTLP_ENDPOINT`
defaults to `http://127.0.0.1:4318`. Tracing is disabled by default; restart
after changes. Start Jaeger before MCP; if it is unavailable at startup, local
export is skipped until MCP restarts. MCP spans exclude prompts, responses, tool
results, and exception text. `run_agent` creates a span and propagates W3C Trace
Context to the Agent API. Dashboard and IDE launches use the same `.env`.

The service instruments the Starlette app returned by the MCP SDK's
[`streamable_http_app()`](https://github.com/modelcontextprotocol/python-sdk/blob/main/docs/run/asgi.md).
The [local observability guide](../../docs/local-observability.md) covers
end-to-end trace setup and verification. Tracing starts at the MCP request;
`run_agent` injects that span's W3C trace context into the Agent API request.
The browser's Next.js MCP client does not propagate its parent trace context,
so the walkthrough shows the MCP-to-Agent-API trace rather than a browser-rooted
trace.

## Ownership and tools

| Owner                                                   | Responsibility                                                       |
|---------------------------------------------------------|----------------------------------------------------------------------|
| Agent Tools MCP                                         | MCP lifecycle, transport, server composition, and tool registration. |
| [`listing-data`](../../packages/listing-data/README.md) | Shared listing fixture access and validation.                        |
| Agent API                                               | Model calls and agent tools used by `run_agent`.                     |

| Tool                        | Result                                                                                                                                      |
|-----------------------------|---------------------------------------------------------------------------------------------------------------------------------------------|
| `list_sample_sale_listings` | Synthetic record IDs and titles.                                                                                                            |
| `get_sample_sale_listing`   | One validated synthetic record by ID.                                                                                                       |
| `run_agent`                 | Agent API final text and A2UI summary.                                                                                                      |
| `show_synthetic_status`     | Fixed `SAMPLE-1` status paired with the interactive `ui://agent-stack-sandbox/synthetic-status.html` resource; accepts `ready` or `review`. |

Listing tools do not call a model; none of these tools writes data. Add tool
groups under `agent_tools_mcp/tools/` when they share this service's lifecycle
and access boundary. Create another MCP service only for an independent
lifecycle or security boundary.
