# GraphQL workbench plan

## Status

Deferred until the service's API contract, local endpoint, authentication, and
read-only resolver behavior can be verified. Resume when those inputs are
available.

## Goal

Add a local `/integrations` connector for executing verified read-only GraphQL
operations and inspecting their responses without tracking business-specific
queries, schemas, endpoints, credentials, or response data.

## Scope

- **Included:** A GraphQL provider using the shared workbench shell and HTTP
  helper; local-only query configuration; response and error inspection.
- **Excluded:** Mutations, subscriptions, unverified resolvers, arbitrary
  browser-supplied endpoints, arbitrary local script execution, production
  deployment, tracked business queries, and persisted response history.

## Current evidence

- The sandbox repository already has a shared `/integrations` shell, provider
  registry, local API routes, fetch helper, and service run inspector. The
  implementation owner is `agent-stack-sandbox/docs/service-workbench.md`.
- No GraphQL connector or GraphQL-specific protocol is registered in the web
  app; verify this in `apps/web/src/components/integrations/integrationCatalog.tsx`
  and `apps/web/src/lib/integrations/connectionCatalog.ts`.
- The workbench's read-only policy requires checking resolver behavior; HTTP
  `POST` and GraphQL `query` syntax alone do not prove that a request has no
  side effects.

## Proposed design

Use a stable, vendor-neutral connector namespace. Keep the endpoint and
credentials in local environment configuration and query documents, variables,
and any response checks in ignored local workbench files. The server adapter
owns authentication, the GraphQL endpoint path, request/response schemas, and
GraphQL error handling. Reuse `fetchServiceRequest` for HTTP mechanics.

Keep query execution limited to operations whose resolver behavior has been
reviewed as read-only. Do not send mutations or subscriptions. Do not persist
requests or responses in this repository. Keep all service-specific query
logic out of tracked source and documentation.

The query-entry UI and declarative response-check format remain open design
choices until the endpoint contract and intended local workflow are known.

## Next steps

1. Obtain the GraphQL API specification and a configured non-production test
   endpoint with local credentials.
2. Identify candidate queries and verify their resolver side effects in the
   owning service; exclude any operation that cannot be established as
   read-only.
3. Select the local query-entry and response-check model, then update this plan
   with measurable acceptance criteria before implementation.

## Closeout

Move lasting connector behavior and safety rules into
`docs/integrations/connector-authoring.md` and its connector-specific guide.
Delete this plan when the GraphQL connector is implemented or the work is
dropped.
