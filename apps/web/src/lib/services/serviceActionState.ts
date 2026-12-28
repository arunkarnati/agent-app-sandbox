import type { ServiceDefinition } from "@/lib/services/serviceCatalog";
import type { ServiceState } from "@/lib/services/types";

export function getServiceActionState(
  service: ServiceDefinition,
  status?: ServiceState,
) {
  return {
    canStart:
      service.launchable && (status?.state === "stopped" || status?.state === "error"),
    canStop:
      service.launchable && status?.managed === true && status.state !== "stopped",
    startLabel: service.id === "mcp-inspector" ? "Launch Inspector" : "Start",
  };
}
