---
name: service-integration-authoring
description: >-
  Use when adding a new live service connector or expanding the service
  workbenches under /integrations in this repository.
metadata:
  short-description: Add a live service connector to the sandbox
---

# Service integration authoring

Implement one live service connector using the existing integration shell,
catalog, server configuration helper, and tracking boundary. Stop when the
connector is implemented and locally verified; do not redesign the shared
workbench for each service.

## Inputs

- **Required:** The service and the read-only interaction the user wants.
- **Optional:** API docs, a checked-out service repository, expected UI behavior,
  and whether live read-only validation is requested.
- If the service or interaction is unclear, first inspect repo docs, source
  checkouts, and specs. Ask only for details that remain necessary to implement
   the protocol correctly. Missing credentials do not block local scaffolding.

## Workflow

1. Read `apps/web/AGENTS.md`, `docs/web-space-selection.md`, and the
   **Add a service connector** section in `docs/service-workbench.md`. Inspect
   the integration catalog, shared shell, inspector, SSE reader, and a nearby
   connector. Read the relevant installed Next.js guide before changing routes.
2. Confirm this is a live service workflow for [`/integrations`](/integrations).
   Identify the
   documented read operation and required response fields. Never write
   connected business data. GraphQL query operations may use HTTP POST; never
   send GraphQL mutations/subscriptions, and verify resolver behavior because
   query syntax alone does not prove read-only behavior. The only existing
   exception is `agent-runtime`: it may start a DEV run in an already-resolved
   DEV session, creating the DEV run record. It must not create a session or
   modify business data; this exception does not authorize writes for another
   connector. See the [connector guide](../../../docs/integrations/connector-authoring.md).
3. Choose a lowercase, URL-safe, non-sensitive namespace for the capability or
   protocol, not the current provider/vendor/product. It should survive a
   provider rename or replacement. Use the namespace for route, API, environment
   variable prefix, server adapter directory, and ignored profile directory.
   Put the provider's current display name only in the ignored
   `apps/web/.local/service-workbench/integration-map.json`; when the provider
   changes, update local mapping and connection settings without renaming code.
   Keep a single UI workbench file flat at
   `apps/web/src/components/integrations/<Name>Workbench.tsx`; add a namespace
   subdirectory only if the connector needs multiple coupled UI modules. Put
   server-only profile, transport, and adapter modules under
   `apps/web/src/lib/server/integrations/<namespace>/`, and local API routes
   under `apps/web/src/app/api/integrations/<namespace>/`.
4. Identify transport and protocol separately. Declare the connector's actual
   choices in `transports` and `protocols` in the integration catalog. Reuse
   `fetchServiceRequest` for HTTP mechanics, `readServerSentEvents` for SSE
   framing, and `withMcpStreamableHttpClient` for MCP Streamable HTTP session
   lifecycle. Use the installed `@ag-ui/client` when the endpoint implements
   the AG-UI contract. Do not add a package when an existing helper or installed
   SDK covers the need; add one only for a concrete protocol gap.
5. Reuse `requireConfiguredServiceOrigin` from
   `@/lib/server/integrations/connectionConfig` for origin shape and HTTPS
   validation. Use the base URL as the sole destination setting. For DEV-only
   operations, show it prominently and require the operator to verify the
   target; a URL cannot independently verify the remote environment. The
   provider adapter owns authentication, endpoint paths, schemas, and protocol
   semantics; shared helpers handle only reusable mechanics and framing. Keep
   credentials, business queries, prompts, mappings, and response examples in
   ignored files under `apps/web/.local/service-workbench/<namespace>/` or
   `apps/web/.env.local` as the guide specifies.
6. Keep API routes local-only with `isLocalDashboardRequest`, validate browser
   input, and call the service adapter. Never accept a browser-supplied
   upstream URL or expose credentials. Return only response fields required by
   the UI. For the approved `agent-runtime` DEV run-record operation, require
   clear UI confirmations that start unchecked, validate them on the server,
   and bind them to the current workflow configuration. Never use this pattern
   to authorize connected business-data writes.
7. Add the connector once to
   `apps/web/src/components/integrations/integrationCatalog.tsx`. Compose its
   component with the existing shell. Select shared presentation modules from
   `workbenchCapabilities.ts` in the integration's `uiCapabilities` list and
   render them through `WorkbenchCapability`. Keep provider-specific
   verification in that integration's adapter and workbench. Add a new shared
   module only when its normalized presentation can serve multiple integrations
   or app surfaces. Do not create a per-service shell or a second
   directory/navigation mechanism.
8. Review tracked and ignored changes against the service-workbench tracking
   boundary. Confirm local private files with `git check-ignore -v`; search the
   diff for real business identifiers, endpoints, prompts, schemas, and
   captured responses. Do not make live upstream calls unless the user asked
   for live validation; then verify the operation is read-only and use only
   configured credentials and endpoints.
9. Run `pnpm lint`, `pnpm typecheck`, and `git diff --check` from `apps/web`.
   Do not run tests unless asked. Summarize the files added, local configuration
   still needed, and verification performed.

This skill may edit connector source, catalog entries, `.env.example`, and
focused workbench documentation. It may create or update ignored local
configuration only when needed for the requested integration. Stop after the
connector is implemented and report any missing local setup; do not connect to
the upstream service as an unrequested extra step.
