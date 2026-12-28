import { SERVICE_CATALOG } from "@/lib/services/serviceCatalog";
import type { HealthCheck } from "@/lib/services/healthCheck";

export type { HealthCheck, HealthCheckStatus } from "@/lib/services/healthCheck";

interface ServiceHealth {
  checks: HealthCheck[];
  mcpTools: { name: string; description: string }[];
  mcpToolsError?: string;
}

interface HealthResponse {
  status?: string;
  detail?: string;
  tools?: { name: string; description?: string }[];
}

const HEALTH_TIMEOUT_MS = 1500;

function serviceUrl(serviceId: string, path: string): string {
  const service = SERVICE_CATALOG.find((item) => item.id === serviceId);
  if (!service) {
    throw new Error(`Unknown service: ${serviceId}`);
  }

  return new URL(path, service.endpoint).toString();
}

async function requestJson(url: string): Promise<{
  response: Response;
  body: HealthResponse;
}> {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
  });
  const body = (await response.json()) as HealthResponse;
  return { response, body };
}

function unavailableCheck(name: string, detail: string): HealthCheck {
  return { name, status: "unavailable", detail };
}

function getUnavailableChecks(serviceId: string, detail: string): HealthCheck[] {
  if (serviceId === "agent-api") {
    return [
      unavailableCheck("API health", detail),
      unavailableCheck("Agent execution readiness", detail),
    ];
  }
  if (serviceId === "agent-tools-mcp") {
    return [
      unavailableCheck("MCP server", detail),
      unavailableCheck("MCP tools", detail),
      unavailableCheck("Agent API for run_agent", detail),
    ];
  }
  if (serviceId === "jaeger") return [unavailableCheck("Jaeger UI", detail)];
  if (serviceId === "mcp-inspector") {
    return [unavailableCheck("Inspector UI", detail)];
  }
  return [unavailableCheck("Web app", detail)];
}

export async function checkServiceHealth(
  serviceId: string,
  reachable: boolean,
): Promise<ServiceHealth> {
  if (!reachable) {
    const detail = "The service port is not responding.";
    const checks = getUnavailableChecks(serviceId, detail);
    return {
      checks,
      mcpTools: [],
      ...(serviceId === "agent-tools-mcp"
        ? { mcpToolsError: "Start the MCP service to load its tools." }
        : {}),
    };
  }

  if (serviceId === "web") {
    try {
      const response = await fetch(serviceUrl("web", "/"), {
        cache: "no-store",
        signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
      });
      return {
        checks: [
          {
            name: "Web app",
            status: response.ok ? "healthy" : "unhealthy",
            detail: response.ok
              ? `HTTP ${response.status}`
              : `The home page returned HTTP ${response.status}.`,
          },
        ],
        mcpTools: [],
      };
    } catch {
      return {
        checks: [unavailableCheck("Web app", "The home page did not respond.")],
        mcpTools: [],
      };
    }
  }

  if (serviceId === "jaeger") {
    try {
      const response = await fetch(serviceUrl("jaeger", "/"), {
        cache: "no-store",
        signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
      });
      return {
        checks: [
          {
            name: "Jaeger UI",
            status: response.ok ? "healthy" : "unhealthy",
            detail: response.ok
              ? "Jaeger is accepting trace queries."
              : `Jaeger returned HTTP ${response.status}.`,
          },
        ],
        mcpTools: [],
      };
    } catch {
      return {
        checks: [unavailableCheck("Jaeger UI", "The Jaeger UI did not respond.")],
        mcpTools: [],
      };
    }
  }

  if (serviceId === "mcp-inspector") {
    try {
      const response = await fetch(serviceUrl("mcp-inspector", "/"), {
        cache: "no-store",
        signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
      });
      return {
        checks: [
          {
            name: "Inspector UI",
            status: response.ok ? "healthy" : "unhealthy",
            detail: response.ok
              ? "MCP Inspector is accepting browser connections."
              : `Inspector returned HTTP ${response.status}.`,
          },
        ],
        mcpTools: [],
      };
    } catch {
      return {
        checks: [
          unavailableCheck("Inspector UI", "The Inspector web UI did not respond."),
        ],
        mcpTools: [],
      };
    }
  }

  if (serviceId === "agent-api") {
    const checks: HealthCheck[] = [];
    try {
      const { response, body } = await requestJson(serviceUrl("agent-api", "/healthz"));
      checks.push({
        name: "API health",
        status: response.ok && body.status === "ok" ? "healthy" : "unhealthy",
        detail:
          response.ok && body.status === "ok"
            ? "Health endpoint returned ok."
            : `Health endpoint returned HTTP ${response.status}.`,
      });
    } catch {
      checks.push(
        unavailableCheck("API health", "The health endpoint did not respond."),
      );
    }

    try {
      const { response, body } = await requestJson(serviceUrl("agent-api", "/readyz"));
      checks.push({
        name: "Agent execution readiness",
        status: response.ok && body.status === "ready" ? "healthy" : "unhealthy",
        detail:
          body.detail ??
          (response.ok
            ? "Readiness check passed."
            : `Readiness returned HTTP ${response.status}.`),
      });
    } catch {
      checks.push(
        unavailableCheck(
          "Agent execution readiness",
          "The readiness endpoint did not respond.",
        ),
      );
    }

    return { checks, mcpTools: [] };
  }

  try {
    const { response, body } = await requestJson(
      serviceUrl("agent-tools-mcp", "/healthz"),
    );
    const tools = (body.tools ?? []).map((tool) => ({
      name: tool.name,
      description: tool.description ?? "",
    }));
    const healthy = response.ok && body.status === "ok";
    const toolsAvailable = healthy && tools.length > 0;
    const checks: HealthCheck[] = [
      {
        name: "MCP server",
        status: healthy ? "healthy" : "unhealthy",
        detail: healthy
          ? "Health endpoint returned ok."
          : `Health endpoint returned HTTP ${response.status}.`,
      },
      {
        name: "MCP tools",
        status: toolsAvailable ? "healthy" : "unhealthy",
        detail: toolsAvailable
          ? `${tools.length} tools registered and available.`
          : "The MCP server did not report any tools.",
      },
    ];

    try {
      const { response: apiResponse, body: apiBody } = await requestJson(
        serviceUrl("agent-api", "/readyz"),
      );
      let readinessStatus: HealthCheck["status"] = "unavailable";
      if (apiResponse.ok && apiBody.status === "ready") {
        readinessStatus = "healthy";
      } else if (apiResponse.status === 503) {
        readinessStatus = "not_configured";
      }
      checks.push({
        name: "Agent API for run_agent",
        status: readinessStatus,
        detail:
          apiBody.detail ??
          (apiResponse.ok ? "Agent API is ready." : "Agent API is not ready."),
      });
    } catch {
      checks.push(
        unavailableCheck(
          "Agent API for run_agent",
          "The Agent API readiness endpoint did not respond.",
        ),
      );
    }

    return {
      checks,
      mcpTools: tools,
      ...(!healthy ? { mcpToolsError: "The MCP health check failed." } : {}),
    };
  } catch {
    const detail = "The MCP health endpoint did not respond.";
    return {
      checks: [
        unavailableCheck("MCP server", detail),
        unavailableCheck("MCP tools", detail),
        unavailableCheck(
          "Agent API for run_agent",
          "The MCP server health check did not complete.",
        ),
      ],
      mcpTools: [],
      mcpToolsError: "Could not load the MCP tool inventory.",
    };
  }
}
