# Local configuration

Open `/configuration` to inspect an allowlist of environment settings loaded by
the Web, Agent API, and Agent Tools MCP processes. Unset safe values show
`Not set`; credential values are never returned, only `Configured` or
`Not configured`.

User information, URL fragments, and credential-like query parameters are
redacted from displayed endpoint values.

The page uses the development-only, same-origin
[`/api/configuration`](../apps/web/src/app/api/configuration/route.ts) route.
It reads the Web allowlist in the Web process and requests each service's
`/debug/configuration` endpoint. The allowlists live in
[`configurationSnapshot.ts`](../apps/web/src/lib/server/configurationSnapshot.ts),
[`agent_api/configuration.py`](../services/agent-api/src/agent_api/configuration.py),
and
[`agent_tools_mcp/configuration.py`](../services/agent-tools-mcp/src/agent_tools_mcp/configuration.py).
Offline services and services with invalid response shapes show a status without
configuration values.

To remove this feature, delete the page, component, Web route and snapshot
helper, remove the navigation item, and remove the two service diagnostic
modules and their route registrations.
