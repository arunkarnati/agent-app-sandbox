import "server-only";
import {
  IntegrationAdapterError,
  requireConfiguredServiceOrigin,
} from "@/lib/server/integrations/connectionConfig";
import { fetchServiceRequest } from "@/lib/server/integrations/serviceFetch";

export function getAgentRuntimeBaseUrl(): URL {
  return requireConfiguredServiceOrigin({
    serviceName: "Agent runtime",
    baseUrlValue: process.env.INTEGRATION_AGENT_RUNTIME_BASE_URL,
  });
}

function getAgentRuntimeConfig(): { baseUrl: URL; token: string } {
  const baseUrl = getAgentRuntimeBaseUrl();
  const token = process.env.INTEGRATION_AGENT_RUNTIME_TOKEN;
  if (!token) {
    throw new IntegrationAdapterError(
      "Configure the DEV agent runtime token in apps/web/.env.local.",
      503,
    );
  }

  return { baseUrl, token };
}

export async function agentRuntimeFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const { baseUrl, token } = getAgentRuntimeConfig();
  const url = new URL(baseUrl);
  const queryIndex = path.indexOf("?");
  const pathname = queryIndex < 0 ? path : path.slice(0, queryIndex);
  const search = queryIndex < 0 ? "" : path.slice(queryIndex + 1);
  url.pathname = `${url.pathname.replace(/\/$/, "")}/api${pathname}`;
  url.search = search;
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);

  return fetchServiceRequest(url, {
    ...init,
    headers,
  });
}
