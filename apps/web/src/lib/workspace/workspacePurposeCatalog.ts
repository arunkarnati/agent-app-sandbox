export const WORKSPACE_PURPOSE_CATALOG = {
  dashboard:
    "Start and stop local sandbox services, check their readiness, and review the tools, connections, and architecture they support. Process controls affect only services started in this local development environment.",
  configuration:
    "View the allowlisted environment values loaded by each local service. Credential values are never returned; only their configured status is shown.",
} as const;
