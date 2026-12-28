# Agent runtime workbench

This guide owns the current `agent-runtime` connector behavior. The generic
connector structure and tracking rules live in the [service workbench
guide](../service-workbench.md); use the [connector authoring
guide](connector-authoring.md) to add another service.

## Local configuration

Set `INTEGRATION_AGENT_RUNTIME_BASE_URL` and
`INTEGRATION_AGENT_RUNTIME_TOKEN` in `apps/web/.env.local`. Keep the origin
pointing to the approved DEV runtime and verify the displayed destination
before running. URL validation cannot establish the remote environment.

The ignored `apps/web/.local/service-workbench/integration-map.json` selects a
registered provider and local display name. The current provider key is
`runtime-a`; the provider's ignored skill profile lives under
`apps/web/.local/service-workbench/agent-runtime/providers/runtime-a/`.
Keep real vendor or service names and business-specific skill IDs, labels,
prompts, and mappings out of tracked code and docs. The neutral `runtime-a`
provider key is a tracked adapter identifier, not a vendor name.

## Capabilities and lifecycle

The shared agent-runtime contract treats prompt-response, skill discovery,
skill runs, event streaming, and existing-session lookup as independent
capabilities. A provider exposes only operations it implements. Each provider
owns its endpoint paths, authentication, wire schemas, and profile parsing; the
contract does not assume a `/skills` endpoint.

The current `runtime-a` provider supports skill discovery, skill runs, event
streaming, and existing-session lookup. It does not support prompt-response.
On page load, the server attempts to resolve the existing DEV session before
rendering the workbench. **Check connection** refreshes skill discovery and
session lookup. If no session is found, or lookup fails, skill-run controls
remain unavailable. The workbench never creates a session.

The skill profile contains a local allowlist and default skill. The UI compares
that allowlist with the provider's live skill catalog and renders the selected
skill's live input schema. Keep real profile values only in the ignored local
profile.

Starting a run reuses the resolved session and creates a DEV run record. Three
unchecked confirmations are required: DEV destination, read-only skill
behavior, and artifact publication disabled. The server checks the
confirmations, local allowlist, and live skill catalog. These confirmations are
operator attestations; they do not prove the remote environment or prevent a
misconfigured skill from making side effects. Verify the selected skill's
tools and DEV runtime configuration before running it.

Event names, captured event payloads, streamed output, and the final response
remain in browser page memory and can be inspected through the shared service
run inspector. The workbench does not persist response history or download
artifacts. The DEV service retains session and run records under its own
retention rules. Session IDs are opaque provider strings and are not stored in
browser storage.

The workbench supports viewport widths of 768 CSS pixels and wider.
