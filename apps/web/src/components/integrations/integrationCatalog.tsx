import type { ComponentType } from "react";
import { AgentApiWorkbenchPage } from "@/components/integrations/AgentApiWorkbenchPage";
import { AgentRuntimeWorkbenchPage } from "@/components/integrations/AgentRuntimeWorkbenchPage";
import { JaegerWorkbenchPage } from "@/components/integrations/JaegerWorkbenchPage";
import { INTEGRATION_METADATA, type IntegrationNamespace } from "./integrationMetadata";

export type IntegrationDefinition = (typeof INTEGRATION_METADATA)[number] & {
  Workbench: ComponentType;
};

const INTEGRATION_WORKBENCHES: Record<IntegrationNamespace, ComponentType> = {
  "agent-api": AgentApiWorkbenchPage,
  "agent-runtime": AgentRuntimeWorkbenchPage,
  traces: JaegerWorkbenchPage,
};

export const integrationCatalog: IntegrationDefinition[] = INTEGRATION_METADATA.map(
  (integration) => ({
    ...integration,
    Workbench: INTEGRATION_WORKBENCHES[integration.namespace],
  }),
);

export function getIntegration(namespace: string): IntegrationDefinition | undefined {
  const integration = INTEGRATION_METADATA.find(
    (candidate) => candidate.namespace === namespace,
  );
  if (!integration) {
    return undefined;
  }

  return {
    ...integration,
    Workbench: INTEGRATION_WORKBENCHES[integration.namespace],
  };
}
