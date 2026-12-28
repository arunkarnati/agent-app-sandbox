import type { ServiceState } from "@/lib/services/types";

const SERVICE_STATE_LABELS: Record<ServiceState["state"], string> = {
  starting: "Starting",
  running: "Running",
  stopping: "Stopping",
  stopped: "Stopped",
  error: "Error",
  external: "Running externally",
};

export function getServiceStatusLabel(status?: ServiceState) {
  return status ? SERVICE_STATE_LABELS[status.state] : "Checking";
}
