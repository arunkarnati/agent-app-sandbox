import type {
  ConnectionProtocolId,
  ConnectionTransportId,
} from "@/lib/integrations/connectionCatalog";
import type { WorkbenchCapabilityId } from "@/lib/integrations/workbenchCapabilities";

export const INTEGRATION_METADATA = [
  {
    namespace: "agent-api",
    name: "Agent API",
    description:
      "Check the local Agent API's health and registered capabilities, then run its fixed synthetic AG-UI verification flow. This workbench targets the configured local backend.",
    transports: ["http", "sse"],
    protocols: ["agUi"],
    uiCapabilities: ["health-checks", "capability-inventory", "run-inspector"],
  },
  {
    namespace: "agent-runtime",
    name: "Agent runtime",
    description:
      "Connect to the configured external Agent Runtime, check its available capabilities, and send read-only prompts. If skill runs are supported, choose a configured skill and run it against the confirmed DEV session with the required read-only and artifact-write confirmations.",
    transports: ["http", "sse"],
    protocols: [],
    uiCapabilities: ["run-inspector"],
  },
  {
    namespace: "traces",
    name: "Jaeger traces",
    description:
      "Search existing local Jaeger traces by service and time window, then inspect span timing and any model or tool content that was explicitly captured. This workbench does not create traces; its clear action deletes all traces and restarts Jaeger.",
    transports: ["http"],
    protocols: [],
    uiCapabilities: [],
  },
] as const satisfies readonly {
  namespace: string;
  name: string;
  description: string;
  transports: readonly ConnectionTransportId[];
  protocols: readonly ConnectionProtocolId[];
  uiCapabilities: readonly WorkbenchCapabilityId[];
}[];

export const INTEGRATION_DIRECTORY_DESCRIPTION =
  "Choose a service workbench to connect to a configured development service, inspect its responses, or run its bounded verification workflow.";

export type IntegrationNamespace = (typeof INTEGRATION_METADATA)[number]["namespace"];
