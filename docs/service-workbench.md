# Service workbench

[`/integrations`](/integrations) hosts local workbenches for inspecting
configured services.
Each connector owns its service-specific API contract and verification flow;
the shared shell owns navigation and reusable presentation.

## Contents

- [Tracking boundary](#tracking-boundary)
- [Shared architecture](#shared-architecture)
- [Transport and protocol boundary](#transport-and-protocol-boundary)
- [Connector guides](#connector-guides)
- [Add a shared UI capability](#add-a-shared-ui-capability)
- [Add a service connector](#add-a-service-connector)

## Tracking boundary

Tracked code may contain reusable transport mechanics, protocol adapters,
generic configuration parsing, local request guards, response filtering, and
generic UI. Do not track business workflows or details that could expose
company or project internals.

Keep service-specific prompts, skill or tool IDs, policy text, private scripts,
business checks and experiments, business-specific test scripts and inputs,
domain-specific queries and schemas, real service URLs, credentials, captured
responses, traces, and customer or operational data in ignored local files.
Generic reusable checks and tests may remain tracked. Use
`apps/web/.local/service-workbench/` for app-owned profiles and query assets;
keep secrets and real endpoint values in `apps/web/.env.local`. Use the
repository-root `scratch/` for ad hoc service checks, experiments, test
scripts, and results. Never copy private values into tracked examples,
fixtures, tests, or docs. Before finishing a connector change, check private
paths with `git check-ignore -v` and search the tracked diff for private
identifiers, prompts, schemas, endpoints, and response data.

The workbench does not dynamically import or execute arbitrary local scripts.
Implement supported interactions through explicit connector adapters.

## Shared architecture

- `integrationCatalog.tsx` registers each stable namespace as a unique map key,
  with generic label, description, workbench component, transport, protocol, and
  selected shared UI capabilities. The directory and
  `/integrations/<namespace>` page derive from this catalog.
- `connectionCatalog.ts` describes connection transports separately from
  application protocols. Metadata does not infer provider support or choose
  API operations.
- `components/integrations/` owns the shared shell and service run inspector.
  The inspector accepts normalized `{ name, payload }` events; connector code
  parses and labels its provider-specific payloads. The shared SSE parser handles
  event framing.
- `workbenchCapabilities.ts` catalogs reusable presentation modules such as
  health checks, capability inventories, and run inspection. These modules
  belong to the integration UI. They do not describe operations advertised by
  an upstream service; app-level capabilities are documented with their owning
  reference or entry point.
- `lib/server/integrations/<namespace>/` owns connector configuration and
  dispatch. Provider adapters own their API paths, authentication, schemas,
  and protocol semantics. A provider-specific transport or profile module is
  optional; add one only when it has distinct behavior. Reuse the shared fetch
  helper for HTTP mechanics.
- `app/api/integrations/<namespace>/` owns local API routes. Routes validate
  browser input and call server-side adapter functions.
- `apps/web/.local/service-workbench/<namespace>/` owns ignored local profiles
  and service-specific workflow configuration. Provider-specific profiles may
  live under `providers/<provider-key>/`.

Use a stable lowercase namespace for a capability or protocol, not a vendor,
product, company, team, or business domain. Keep a changeable display name and
neutral provider key in the ignored
`apps/web/.local/service-workbench/integration-map.json`. The map may select a
registered implementation but must not supply module paths, endpoints, or
credentials. A provider rename should change local mapping and connection
settings, not code paths.

## Transport and protocol boundary

HTTP is a request/response transport; SSE frames an event stream carried over
HTTP. AG-UI defines agent events that commonly use HTTP with SSE. MCP defines
its own operations and messages and can use Streamable HTTP. These terms are
not interchangeable.

- `requireConfiguredServiceOrigin` validates a configured origin.
- `fetchServiceRequest` handles reusable HTTP mechanics such as timeouts,
  no-store caching, and default JSON headers. It does not choose paths,
  authentication, or schemas.
- `readServerSentEvents` parses SSE framing; the connector interprets payloads.
- `withMcpStreamableHttpClient` manages an MCP client connection lifecycle;
  the connector owns its endpoint, tool/resource policy, and schema.
- `@ag-ui/client` is available for endpoints that implement the AG-UI contract.

Prefer existing helpers and installed SDKs before adding a dependency. The
catalog declares only the transports and protocols a workbench actually uses.
See the [connector authoring guide](integrations/connector-authoring.md) for
the implementation sequence and safety requirements.

## Connector guides

- [Agent runtime workbench](integrations/agent-runtime.md) — provider
  capabilities, existing DEV session lookup, and approved DEV run behavior.
- [Local Agent API workbench](integrations/agent-api.md) — local diagnostics
  and synthetic verification run.

The application-global inspector is tied to local AG-UI/A2UI state. Service
workbenches use provider-neutral inspector components and must not route
upstream payloads through those global panels.

## Add a shared UI capability

Implement a presentation module only when multiple connectors or surfaces can
use its normalized props. Register its ID in
`workbenchCapabilities.ts`, define typed props and a renderer in
`WorkbenchCapability.tsx`, normalize service data in each adapter, and select
the module through the integration catalog. Keep one-off controls and provider
verification in the provider workbench. The connector authoring guide owns the
complete checklist.

## Add a service connector

Follow the [connector authoring guide](integrations/connector-authoring.md).
