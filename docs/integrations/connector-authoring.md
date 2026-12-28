# Add a service connector

Use this guide to add one connector to [`/integrations`](/integrations) without
rebuilding its
shell, route directory, or shared inspector. Each connector owns its API paths,
authentication, request and response schemas, protocol parsing, and
service-specific verification. The shared shell owns navigation and reusable
presentation; see the [workbench architecture](../service-workbench.md).

## Read-only boundary

Use read-only upstream operations. Never send business-data writes, GraphQL
mutations or subscriptions, or operations whose side effects are unknown. A
GraphQL `query` is not proof that its resolver is read-only; verify the
resolver behavior.

The existing `agent-runtime` connector has one explicit DEV-only exception: it
may start a configured skill run in an already-resolved DEV session, creating
the DEV run record. It must not create a session, publish artifacts, or enable
skills that write to connected business services. This exception does not
authorize writes by any other connector.

## Steps

1. **Confirm the interaction.** Read the service's checked-out documentation
   or authoritative API specification. Identify the operation, response, and
   verified side-effect boundary. Do not make a live request unless the user
   asks for live validation.
2. **Choose a namespace.** Use one lowercase, URL-safe, non-sensitive key for
   the connector's stable capability or protocol. Reuse it for the route, API,
   environment-variable prefix, server modules, and ignored local profile. Do
   not use a vendor, product, company, team, or business-domain name when a
   neutral name works. Put a changeable display name and provider key in the
   ignored `integration-map.json`; code must select only a registered provider.
3. **Add local configuration.** Put profiles, queries, field selections,
   variables, prompts, and workflow mappings in
   `apps/web/.local/service-workbench/<namespace>/`. Put real endpoints and
   credentials in `apps/web/.env.local`; add only empty generic variable names
   to `apps/web/.env.example`. Verify private paths with `git check-ignore -v`.
   Never save captured service responses in tracked fixtures or docs. The
   workbench does not dynamically import or execute local business scripts;
   expose supported operations through the explicit adapter.
4. **Add the provider adapter.** Create
   `apps/web/src/lib/server/integrations/<namespace>/`. Validate the configured
   origin with `requireConfiguredServiceOrigin` and use the base URL as the
   sole destination setting. Name it
   `INTEGRATION_<NAMESPACE>_BASE_URL`; add only the server-side auth setting
   the service requires. Use `fetchServiceRequest` for shared HTTP mechanics.
   The provider adapter constructs paths, applies authentication, validates
   request/response schemas, and interprets its protocol. Add separate
   transport or profile modules only when they have distinct behavior.
5. **Add local API routes.** Create
   `apps/web/src/app/api/integrations/<namespace>/route.ts`; add nested routes
   only for separate operations such as event streams. Call
   `isLocalDashboardRequest`, validate browser input with Zod, and call the
   server adapter. Never accept a browser-supplied upstream URL or arbitrary
   operation, and never expose credentials. Return only fields required by the
   UI; propagate safe errors through `IntegrationAdapterError`.
6. **Build the workbench.** Add a focused component under
   `apps/web/src/components/integrations/` and compose it with the existing
   shell. Reuse `ServiceRunInspector`, `readServerSentEvents`, `JsonPreview`,
   and shared health or capability panels where their normalized contracts
   fit. Pass inspector events as paired `{ name, payload }` values so malformed
   or provider-specific frames remain inspectable without desynchronizing the
   timeline. Keep diagnostics and run workflows in focused components when they
   have separate state or side-effect boundaries. Keep provider-specific
   verification and forms in the provider's workbench and adapter.
7. **Register once.** Add one generic entry in
   `apps/web/src/components/integrations/integrationCatalog.tsx`. Declare only
   the connector's actual transports and protocols. Select shared UI modules
   in `uiCapabilities` and render them through `WorkbenchCapability`.
8. **Review and verify.** Search tracked and ignored changes for real business
   identifiers, endpoints, prompts, schemas, and captured responses. From
   `apps/web/`, run `pnpm lint`, `pnpm typecheck`, and `git diff --check`; do
   not run tests unless requested. Do not contact upstream services unless
   live validation was requested; then use configured credentials and verified
   read-only operations.

## Add a shared presentation module

When the same presentation is useful across connectors, add a neutral ID,
label, and description to `workbenchCapabilities.ts`; define typed props and a
renderer in `WorkbenchCapability.tsx`; normalize each provider's data in its
adapter; then select the module in its `uiCapabilities` list. Keep one-off
controls local to the provider workbench.
