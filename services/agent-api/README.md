# Agent API Service

## Contents

- [Role](#role)
- [Capabilities](#capabilities)
- [Configure and run](#configure-and-run)
- [Optional agent evaluation](#optional-agent-evaluation)
- [Optional OpenTelemetry traces](#optional-opentelemetry-traces)
- [API reference](#api-reference)

## Role

FastAPI hosts the HTTP API; Pydantic AI runs the model-facing agent. The AG-UI
adapter streams agent runs to the web app's CopilotKit Runtime and the MCP
`run_agent` tool. This service owns Gemini inference, agent tools, skill loading,
subagent delegation, and A2UI output. See the [architecture guide](../../docs/architecture.md).

## Capabilities

Uses `gemini-3.5-flash-lite` for the following paths:

| Capability            | Behavior                                                                                                                                              |
|-----------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|
| Sample catalog        | Returns deterministic synthetic items.                                                                                                                |
| Listing research      | `listing_research_agent` retrieves one validated listing; AG-UI snapshots expose parent and child steps.                                              |
| `listing-brief` skill | Loads allowlisted instructions on demand, retrieves validated data, and can render an A2UI summary.                                                   |
| Human approval        | `human_approval_demo_agent` demonstrates deferred tool approval and resume over AG-UI.                                                                |
| MCP Apps              | `mcp_apps_demo_agent` receives a request-scoped synthetic MCP tool from CopilotKit middleware.                                                        |
| A2UI v1.0             | Summary and Express tools emit v1.0 operations; the agent can decompile supplied BasicCatalog structure.                                         |
| A2UI Express          | The SDK compiles model-authored targeted updates against accepted renderer state; the page-builder probe covers scoped parallel section fills and review. |
| Template hydration    | Generated source uses a model designer on cache miss; authored source compiles maintained templates without a model call.                             |

To add another runtime skill, follow the [Agent Skill authoring
how-to](../../docs/agent-skill-authoring.md).

## Model retry scope

`ModelRetry` carries correction feedback; it does not decide what work runs
again. The retry scope comes from the code that catches it or the agent/tool
boundary it reaches. In the page-builder, `_design_section_update` catches
validation errors inside a three-attempt loop and calls the section designer
again with the same section and the error feedback. Successful sections and the
page scaffold are not rerun. See the
[model retry scope diagram](../../docs/diagrams/model-retry-scope.mmd).

This local loop is separate from Pydantic AI tool retries. For example,
`render_express_page_update` re-raises a validation error as `ModelRetry` from a
tool decorated with `retries=3`; that feedback returns to the calling model,
which may call the tool again within its configured retry budget. To find what
retries in another path, follow the raised exception to its nearest `except`,
loop, or framework boundary.

### Replay comparison probe

This deterministic backend probe compares local replay with SDK `RendererState`
using identical synthetic Express targets and accepted `a2ui-surface` history.
It remains separate from the direct-update page-builder probe.

**Workflow:** Check payload/mode → replay activities → compile against the
request catalog → diff/scope → validate → emit updates and record history.

Run from this service directory; no model key or running server is needed:

```sh
uv run --frozen python scripts/compare_a2ui_replay.py
```

For both replay states, compiler snapshots, patches, stage traces, correction
feedback, and recorded activities:

```sh
uv run --frozen python scripts/compare_a2ui_replay.py --json
```

- **Versions:** Locked environment; baseline SDK/core `0.12.0`/`0.7.1`;
  candidate `0.14.1`/`0.9.0`. The driver uses transient `uv --with` overlays;
  dependency files remain unchanged. Initial runs may download packages.
- **Verification:** Fifteen scenarios cover no-ops, removals, boolean/number
  changes, array holes, root clears, section replacements, final review, and
  rejection/correction. Generic hyphenated-property checks expose catalog adapters.
- **Output:** Counts compare emitted operations; JSON traces distinguish
  `{"sparse_slot": true}` from `null`. Reference patches must stay identical
  across SDK versions before replay differences are reported.
- **Boundaries:** Fixtures stand in for model output; publication is captured
  in memory. This verifies backend mechanics, not a live model, browser, or
  product-specific catalog/renderer. Existing chat probes retain their own
  tool-result history and orchestration.

Template generation, source boundaries, cache identity, and hydration behavior
are documented in the [A2UI template flow guide](../../docs/a2ui-template-flow.md).

## Configure and run

```sh
cp .env.example .env
./run-service.sh
```

Before launch, set `GOOGLE_API_KEY` in `.env`. Run from
`services/agent-api/`. Dashboard and terminal launches use the same launcher;
it requires `.env`, clears inherited model and tracing settings, then
loads this service's configuration. Without a key, health checks work and agent
requests return `503`. Restart after changing `.env`; use synthetic prompts.

The service listens at [http://127.0.0.1:8003/](http://127.0.0.1:8003/).
`/healthz` checks process health; `/readyz` checks whether a key is configured,
without contacting Gemini or validating the key.

When started through the sandbox's shared controls on macOS/Linux, Agent API
survives web app restarts. Stop it through **Required services** or the
dashboard; for a terminal launch, stop it where it was launched.
See [service lifetimes and shutdown](../../README.md#service-lifetimes-and-shutdown)
for the complete ownership and shutdown rules.

## Optional agent evaluation

The [learning guide](../../docs/agent-evaluations.md) explains the example and
its limits. From this directory, run the live model-backed case explicitly:

```sh
uv run --env-file .env python evals/listing_brief.py
```

## Optional OpenTelemetry traces

Tracing is off by default. Set `OBSERVABILITY_ENABLED=true` to export Agent API
spans to local Jaeger; content stays excluded unless
`OBSERVABILITY_CAPTURE_CONTENT=true`. The [local observability guide](../../docs/local-observability.md)
covers destinations, content capture, trace names, and verification. Start
Jaeger before the Agent API; if it is unavailable at startup, local export is
skipped until the Agent API restarts.

To remove LangSmith export without changing local Jaeger tracing, remove
`LANGSMITH_OTEL_TRACES_ENDPOINT`, `LANGSMITH_API_KEY`, `LANGSMITH_AGENT_ID`,
and `LANGSMITH_AGENT_ENVIRONMENT` from env files; delete
`configure_langsmith_exporter` and its call; remove its cases from
`tests/test_observability.py` and matching `unset` entries from
`run-service.sh`; then remove LangSmith guidance from this README and the local
observability guide. No LangSmith-specific package is installed.

## API reference

| Endpoint                                              | Purpose                                                                                                                      |
|-------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------|
| [`/docs`](http://127.0.0.1:8003/docs)                 | Swagger UI.                                                                                                                  |
| [`/openapi.json`](http://127.0.0.1:8003/openapi.json) | OpenAPI document.                                                                                                            |
| `GET /debug/skills`                                   | Skill names and descriptions; does not load instructions.                                                                    |
| `GET /debug/capabilities`                             | Tools, skills, and subagents with source and availability; availability reflects key configuration, not Gemini connectivity. |
| `GET /debug/agent-tools`                              | Registered function tools and JSON argument schemas grouped by selectable Agent API agent.                                    |
| `POST /debug/agent-tools/invoke`                      | Directly invokes a registered tool that does not require an active model-run context.                                         |
| `POST /debug/workbench-run`                           | Streams one fixed synthetic AG-UI verification prompt using only the read-only sample catalog tool.                          |
| `POST /debug/a2ui-catalog-demo`                       | Runs the A2UI chat probe with its request-scoped synthetic v1.0 catalog.                                                     |
| `POST /debug/mcp-apps-demo`                           | Runs the MCP Apps probe with its request-scoped frontend tool.                                                               |
| `POST /debug/a2ui-express-update-adapter-demo`         | Runs the isolated synthetic Express-to-update adapter probe; does not use production application code.                       |
| `POST /debug/a2ui-express-incremental-demo`           | Runs the experimental synthetic probe; compiles model-authored `surface(update=true)` edits directly into A2UI operations.   |
| `POST /debug/a2ui-express-page-builder-demo`          | Runs the synthetic direct-update page-builder probe: scaffold, parallel scoped fills, final review, and targeted edits.        |
| `POST /probes/document-extraction`                    | Extracts structured fields and page quotes from one in-memory PDF up to 5 MiB using the configured model.                    |
| `POST /debug/tools/compile-express`                   | Compiles Express and merges sample data; optionally accepts a request-scoped catalog schema.                                 |
| `POST /debug/tools/validate-snapshot`                 | Checks v1.0 structure, catalog components, references, and bindings; optionally accepts a request-scoped schema.             |
| `POST /debug/tools/decompile-snapshot`                | Inspector endpoint that converts v1.0 structure to Express without hydrated data.                                           |
| `POST /debug/human-in-the-loop`                       | Runs the synthetic approval agent used by the Human-in-the-loop probe.                                                       |

See the root [README](../../README.md) for full-stack setup.

The default Pydantic AI agent also exposes `decompile_a2ui_snapshot` as a
model-callable tool. It accepts A2UI v1.0 BasicCatalog operations and returns
reusable Express structure without hydration data; the HTTP endpoint above
remains available to the Inspector.

The [`/integrations/agent-api`](/integrations/agent-api) connector's diagnostics
and synthetic run are
documented in the [local Agent API workbench guide](../../docs/integrations/agent-api.md).
