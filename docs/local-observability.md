# Local observability

Use this guide to export and inspect local traces for browser chat or an MCP
`run_agent` call. The [architecture guide](architecture.md#local-observability)
shows which processes participate in each trace.

## Contents

- [Start Jaeger](#start-jaeger)
- [Configure tracing](#configure-tracing)
- [Inspect model output](#inspect-what-the-model-generated)
- [Browse traces](#browse-traces-in-the-sandbox)
- [Clear traces](#clear-traces-and-start-fresh)
- [Verify browser tracing](#verify-browser-chat-tracing)
- [Verify MCP tracing](#verify-mcp-tracing)

## Start Jaeger

Install a Jaeger v2 binary from the [official downloads](https://www.jaegertracing.io/download/)
and add `jaeger` to `PATH`, or set `JAEGER_BINARY` in
`apps/web/.env.local`. Start Jaeger from the traces page or dashboard. Its
loopback UI is [http://127.0.0.1:16686](http://127.0.0.1:16686); OTLP/HTTP
listens at `http://127.0.0.1:4318`.

On macOS and Linux, sandbox-launched Jaeger runs independently of the web app,
using the same persistent process controller as Agent API and Agent Tools MCP.
Restarting the web app preserves Jaeger's process and in-memory traces; the
service controls recover ownership from ignored local process metadata under
`apps/web/.local/services/jaeger/`. Startup output goes to `output.log` there.
Stop Jaeger explicitly with its **Stop** button, or use **Clear all traces** to
restart it and discard traces. Processes started outside the sandbox remain
external and cannot be stopped by its controls.
See [service lifetimes and shutdown](../README.md#service-lifetimes-and-shutdown)
for the full service table and how to stop persistent services when the web
app is already stopped.

## Configure tracing

Set `OBSERVABILITY_ENABLED=true` in the env files for the processes in the
selected path, then restart those processes. Each service loads its own env
file; settings do not inherit from the web app.

| Trace path      | Enable in                                                  | Restart               |
|-----------------|------------------------------------------------------------|-----------------------|
| Browser chat    | `apps/web/.env.local`, `services/agent-api/.env`           | Web app and Agent API |
| MCP `run_agent` | `services/agent-tools-mcp/.env`, `services/agent-api/.env` | MCP and Agent API     |

All three env examples default tracing to `false`. Set
`OTEL_EXPORTER_OTLP_ENDPOINT` in the relevant env files to change the default
`http://127.0.0.1:4318` receiver. The web and MCP services identify themselves
as `agent-stack-sandbox-web` and `agent-stack-sandbox-agent-tools-mcp` in Jaeger.
Tracing excludes message content by default. Binary content and model request
parameters remain excluded even when content capture is enabled.

Agent API and MCP check a loopback OTLP receiver once at startup. If Jaeger is
not listening, they skip the local exporter instead of retrying failed batches.
Start Jaeger first, then start or restart the trace-producing services. The
Agent API's separate LangSmith exporter remains available when local Jaeger is
off.

The Agent API can additionally export its spans to LangSmith. Set
`LANGSMITH_OTEL_TRACES_ENDPOINT`, `LANGSMITH_API_KEY`,
`LANGSMITH_AGENT_ID`, and `LANGSMITH_AGENT_ENVIRONMENT` in
`services/agent-api/.env`; keep the API key in this ignored local file. The web
and MCP services continue exporting only to Jaeger, so LangSmith shows the Agent
API portion of a trace while Jaeger retains the full cross-service trace. When
`OBSERVABILITY_CAPTURE_CONTENT=true`, prompts, model responses, and tool
arguments/results are sent to both destinations. Use synthetic, nonconfidential
prompts only.

### Read Agent API trace names in LangSmith

| Span name | Meaning | Name source |
|---|---|---|
| `<agent_name> <METHOD> <route>` | Root HTTP request, e.g. `workbench_verification` on [POST `/debug/workbench-run`](../services/agent-api/src/agent_api/main.py#L1027) | [`AGENT_ROUTES`](../services/agent-api/src/agent_api/agent_catalog.py#L24) |
| `invoke_agent <agent_name>` | Pydantic AI agent run | [`AgentName`](../services/agent-api/src/agent_api/agent_catalog.py#L6), set on the `Agent` constructor |
| `chat <model_name>` | Model call | Configured model |
| `<tool_name>` | Tool call | Tool function name |
| HTTP `receive` / `send` | Request and stream transport | FastAPI instrumentation |

**Add an agent:** add its stable value to [`AgentName`](../services/agent-api/src/agent_api/agent_catalog.py#L6) and use it in the `Agent` constructor.

**Name its route:** add `(METHOD, "/route") -> AgentName` to [`AGENT_ROUTES`](../services/agent-api/src/agent_api/agent_catalog.py#L24). Each route that invokes the agent needs an entry; subagents do not.

## Inspect what the model generated

1. Set `OBSERVABILITY_CAPTURE_CONTENT=true` alongside
   `OBSERVABILITY_ENABLED=true` in `services/agent-api/.env`, then restart the
   Agent API. Use synthetic, nonconfidential prompts: this setting records
   prompts, model responses, and tool arguments/results in Jaeger.
2. Run a new prompt from a probe or through MCP `run_agent`.
3. Open [Jaeger traces](/integrations/traces), select the service and time
   range, search, and choose the new trace from its probe/workflow group.
   Each group lists newest runs first; **Errors only** narrows the results to
   traces with error spans.
4. Expand **Model output** on each model-call span. **Generated text** shows
   text returned by that call; **Tool call** shows the tool name, call ID, and
   generated arguments. Calls appear in span start-time order, including
   subagent calls. This is the model response before application processing,
   such as A2UI compilation; a tool-only response has no generated text.

Older traces cannot recover content that was not recorded. A model call with
missing output explains how to record a new run; malformed recorded output is
reported separately. Disable `OBSERVABILITY_CAPTURE_CONTENT` and restart the
Agent API to return to metadata-only capture.

## Browse traces in the sandbox

Open [Jaeger traces](/integrations/traces) to search traces already stored in
the local Jaeger service. The page lists service names, trace summaries, and
span timing and status. It does not start an agent run or create a trace. Its
**Required services** panel shows Jaeger status, health, and Start/Stop controls;
starting Jaeger refreshes the trace service list when it becomes available.
The Agent API and MCP service are needed only for the trace-producing workflow,
not for browsing stored traces.

New CopilotKit probe requests carry an allowlisted probe ID as
`sandbox.workflow`; MCP `run_agent` spans carry `mcp-run-agent`. Probe labels
take precedence when both occur in one trace. These labels do not include
prompts, thread IDs, or arbitrary request URLs. Older traces and requests
without a recognized label appear under **Unlabeled traces**. Restart the MCP
service after updating it to record workflow labels on future MCP runs.

Search uses one bounded Jaeger trace query (up to 100 traces) so the server can
derive workflow labels, counts, and timing from span metadata; the browser
receives only trace summaries. The newest-first order applies to the returned
results, and groups are ordered by their newest result. Filtering a selected
trace out with **Errors only** clears its span selection.

The viewer returns span metadata and an allowlisted model output projection:
model name, generated text, and tool-call names, IDs, and arguments. It does
not expose input messages, tool results, arbitrary attributes/events, or binary
parts. Jaeger itself can hold prompts and tool results when content capture is
enabled. Jaeger stores traces in memory in the current sandbox setup, so
stopping Jaeger clears them. The viewer uses Jaeger's stable v3 JSON query API;
see the [Jaeger API documentation][jaeger-api].

[jaeger-api]: https://www.jaegertracing.io/docs/latest/architecture/apis/

## Clear traces and start fresh

In [Jaeger traces](/integrations/traces), choose **Clear all traces** and
confirm. This clears the local Jaeger store across **all services**, regardless
of the selected service, time range, or filters. The action restarts only a
running Jaeger owned by the sandbox, including after a web restart; externally started processes must be
managed where they were launched.

The viewer waits for Jaeger's query endpoint to become ready, clears its
results, selected trace, spans, and span/errors-only filters, then refreshes the
service list.
If Jaeger stops but fails to restart, old results are still removed and the
viewer reports the restart failure; recover from the service dashboard.
Canceling confirmation leaves everything unchanged. Active exporters may
send queued or new spans after the restart, so new traces can appear immediately.

## Verify browser chat tracing

1. Start Jaeger and confirm its dashboard health check passes.
2. Enable tracing for the web app and Agent API, then restart both processes.
3. Open [`/probes/subagent-listing-brief`](/probes/subagent-listing-brief) and
   run the [subagent smoke
   prompt](agent-smoke-prompts.md#delegate-listing-research-to-a-subagent).
4. In [Jaeger traces](/integrations/traces) or the Jaeger UI, open the latest
   `agent-stack-sandbox-web` trace. It should include the Agent API request and
   Pydantic AI agent, model, and tool spans under the same trace. The probe's
   Agent Flow inspector shows the corresponding steps.

## Verify MCP tracing

1. Enable tracing for the MCP and Agent API services, restart both, and start
   Jaeger and MCP from the dashboard.
2. Open [`/probes/mcp-tools`](/probes/mcp-tools), select `run_agent`, and call it
   with a synthetic prompt. Its **End-to-end trace walkthrough** searches Jaeger
   for the new trace, displays the shared trace ID, and shows the MCP tool span's
   ID as the parent of the Agent API request span.
3. Open the [Jaeger workbench](/integrations/traces), find the same trace ID, and
   inspect the remaining Agent API spans. Confirm the MCP request,
  `mcp.tool.run_agent`, and Agent API spans share the same trace ID.

The MCP trace begins at the MCP server request. The dashboard's Next.js MCP
client does not propagate its parent trace context yet. Stopping Jaeger does
not stop app requests, but clears its in-memory traces.
