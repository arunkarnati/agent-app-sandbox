import "server-only";
import {
  IntegrationAdapterError,
  requireConfiguredServiceOrigin,
} from "@/lib/server/integrations/connectionConfig";
import { fetchServiceRequest } from "@/lib/server/integrations/serviceFetch";

export interface AgentApiTransportOptions {
  timeoutMs?: number;
}

export function getAgentApiBaseUrl(): URL {
  const baseUrl = requireConfiguredServiceOrigin({
    serviceName: "Agent API",
    baseUrlValue: process.env.AGENT_URL,
  });

  if (baseUrl.hostname !== "localhost" && baseUrl.hostname !== "127.0.0.1") {
    throw new IntegrationAdapterError(
      "The Agent API workbench connects only to the local backend configured by AGENT_URL.",
      403,
    );
  }

  return baseUrl;
}

export function agentApiFetch(
  path: string,
  init: RequestInit = {},
  { timeoutMs }: AgentApiTransportOptions = {},
): Promise<Response> {
  return fetchServiceRequest(new URL(path, getAgentApiBaseUrl()), init, { timeoutMs });
}
