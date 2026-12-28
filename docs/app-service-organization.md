# App and Service Organization Guidance

## Rule

- Put user-facing applications under `apps/<app-name>/` and independently
  runnable non-UI services under `services/<service-name>/`.
- Name each app or service for its responsibility. Add an interface or protocol
  suffix only when it clarifies the role, such as `agent-api` or
  `agent-tools-mcp`; avoid generic identities such as `frontend` and
  `backend` for new components.
- Before planning a new app or service, define its responsibility, interface,
  runtime and lifecycle, data ownership, dependencies, and whether it needs an
  independent process or deployment.
- Put shared implementation in `packages/` only when multiple apps or services
  need a clear reusable contract. Do not make one service depend on another
  service's application internals.
- The current layout is `apps/web/`, `services/agent-api/`, and
  `services/agent-tools-mcp/`, with shared listing data in
  `packages/listing-data/`.

## Scope

Use this guidance when planning or changing applications, independently
launchable services, and shared packages in Agent Stack Sandbox.

## Reason

Capability-based names make each runtime and its ownership easier to find as
the sandbox grows, while explicit boundaries prevent shared code from becoming
coupled to another service's implementation.
