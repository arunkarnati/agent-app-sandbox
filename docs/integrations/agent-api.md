# Local Agent API workbench

The `agent-api` connector inspects this repository's local FastAPI service.
It reuses `AGENT_URL` from `apps/web/.env.local` and accepts only
`localhost` or `127.0.0.1`; it does not add another destination setting.

## Diagnostics

The workbench checks `GET /healthz`, `GET /readyz`, and
`GET /debug/capabilities`. These calls do not invoke Gemini or start an agent
run. Health, readiness, and registered capabilities render separately from
model-run evidence.

## A2UI tools

The **A2UI tools** workspace tab contains synthetic utilities for compiling
Express, validating snapshots, converting snapshots to Express, comparing
snapshots, and browsing examples. Compilation, comparison, and examples run in
the browser; validation and decompilation call this local Agent API.

## Synthetic verification

**Run synthetic verification** sends the fixed `synthetic-catalog` scenario to
`POST /debug/workbench-run`. The route rejects arbitrary prompts. The backend
uses a dedicated verification agent with only the read-only synthetic catalog
tool; the request invokes Gemini and requires `GOOGLE_API_KEY` in
`services/agent-api/.env`.

The shared `ServiceRunInspector` shows AG-UI events, event payloads, streamed
output, and the final response. This connector's diagnostics and verification
are local to the sandbox; they do not verify or modify external services.
