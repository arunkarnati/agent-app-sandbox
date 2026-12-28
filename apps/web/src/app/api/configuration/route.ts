import { isLocalDashboardRequest } from "@/lib/server/localDashboardRequest";
import {
  readConfigurationSnapshot,
  sanitizeRemoteSnapshot,
} from "@/lib/server/configurationSnapshot";

const SERVICE_CONFIGURATIONS = [
  {
    id: "web",
    name: "Web",
    url: undefined,
    settings: [
      "AGENT_URL",
      "AG_UI_BACKEND_URL",
      "OBSERVABILITY_ENABLED",
      "OTEL_EXPORTER_OTLP_ENDPOINT",
      "JAEGER_BINARY",
      "COPILOTKIT_TELEMETRY_DISABLED",
    ],
    secrets: ["INTEGRATION_AGENT_RUNTIME_TOKEN"],
  },
  {
    id: "agent-api",
    name: "Agent API",
    url: "http://127.0.0.1:8003/debug/configuration",
    settings: [
      "OBSERVABILITY_ENABLED",
      "OBSERVABILITY_CAPTURE_CONTENT",
      "OTEL_EXPORTER_OTLP_ENDPOINT",
      "LANGSMITH_OTEL_TRACES_ENDPOINT",
      "LANGSMITH_AGENT_ID",
      "LANGSMITH_AGENT_ENVIRONMENT",
    ],
    secrets: ["GOOGLE_API_KEY", "LANGSMITH_API_KEY"],
  },
  {
    id: "agent-tools-mcp",
    name: "Agent Tools MCP",
    url: "http://127.0.0.1:8000/debug/configuration",
    settings: ["AGENT_API_URL", "OBSERVABILITY_ENABLED", "OTEL_EXPORTER_OTLP_ENDPOINT"],
    secrets: [],
  },
] as const;

const CONFIGURATION_TIMEOUT_MS = 1500;

interface ServiceConfigurationResult {
  id: string;
  name: string;
  status: "available" | "offline" | "invalid-response";
  settings: { key: string; value: string }[];
  secrets: { key: string; configured: boolean }[];
}

export async function GET(request: Request) {
  if (!isLocalDashboardRequest(request)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const services = await Promise.all(
    SERVICE_CONFIGURATIONS.map(async (service): Promise<ServiceConfigurationResult> => {
      if (service.id === "web") {
        const snapshot = readConfigurationSnapshot(
          service.name,
          service.settings,
          service.secrets,
        );
        return { id: service.id, name: service.name, status: "available", ...snapshot };
      }

      let response: Response;
      try {
        response = await fetch(service.url, {
          cache: "no-store",
          signal: AbortSignal.timeout(CONFIGURATION_TIMEOUT_MS),
        });
      } catch {
        return {
          id: service.id,
          name: service.name,
          status: "offline",
          settings: [],
          secrets: [],
        };
      }

      if (!response.ok) {
        return {
          id: service.id,
          name: service.name,
          status: "invalid-response",
          settings: [],
          secrets: [],
        };
      }

      try {
        const snapshot = sanitizeRemoteSnapshot(
          service.name,
          service.settings,
          service.secrets,
          await response.json(),
        );
        return { id: service.id, name: service.name, status: "available", ...snapshot };
      } catch {
        return {
          id: service.id,
          name: service.name,
          status: "invalid-response",
          settings: [],
          secrets: [],
        };
      }
    }),
  );

  return Response.json(
    { services, checkedAt: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
