import "server-only";
import { randomUUID } from "node:crypto";
import { IntegrationAdapterError } from "@/lib/server/integrations/connectionConfig";
import type {
  AgentApiCapability,
  AgentApiDiagnosticCheck,
  AgentApiDiagnostics,
} from "@/lib/integrations/agentApi/contracts";
import { AGENT_API_SMOKE_PROMPT } from "@/lib/integrations/agentApi/contracts";
import {
  agentApiFetch,
  getAgentApiBaseUrl,
} from "@/lib/server/integrations/agentApi/transport";

const DIAGNOSTIC_TIMEOUT_MS = 2000;

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

async function readJsonEndpoint(
  path: string,
): Promise<{ response: Response; payload: unknown }> {
  const response = await agentApiFetch(
    path,
    { headers: { Accept: "application/json" } },
    { timeoutMs: DIAGNOSTIC_TIMEOUT_MS },
  );
  const payload: unknown = await response.json().catch(() => null);
  return { response, payload };
}

function unavailableCheck(
  id: AgentApiDiagnosticCheck["id"],
  label: string,
): AgentApiDiagnosticCheck {
  return {
    id,
    name: label,
    status: "unavailable",
    detail: "The Agent API endpoint did not respond.",
  };
}

async function checkHealth(): Promise<AgentApiDiagnosticCheck> {
  try {
    const { response, payload } = await readJsonEndpoint("/healthz");
    const status = asRecord(payload)?.status;
    return {
      id: "health",
      name: "API health",
      status: response.ok && status === "ok" ? "healthy" : "unhealthy",
      detail:
        response.ok && status === "ok"
          ? "The API health endpoint returned ok."
          : `Health check returned HTTP ${response.status}.`,
    };
  } catch {
    return unavailableCheck("health", "API health");
  }
}

async function checkReadiness(): Promise<AgentApiDiagnosticCheck> {
  try {
    const { response, payload } = await readJsonEndpoint("/readyz");
    const body = asRecord(payload);
    const ready = response.ok && body?.status === "ready";
    let status: AgentApiDiagnosticCheck["status"] = "unhealthy";
    if (ready) {
      status = "healthy";
    } else if (body?.status === "not_ready") {
      status = "not_configured";
    }

    let detail = `Readiness check returned HTTP ${response.status}.`;
    if (typeof body?.detail === "string") {
      detail = body.detail;
    } else if (ready) {
      detail = "The Agent API is ready to run the model.";
    }

    return {
      id: "readiness",
      name: "Model readiness",
      status,
      detail,
    };
  } catch {
    return unavailableCheck("readiness", "Model readiness");
  }
}

function normalizeCapabilities(payload: unknown): AgentApiCapability[] {
  const items = asRecord(payload)?.capabilities;
  if (!Array.isArray(items)) {
    return [];
  }

  return items.flatMap((item): AgentApiCapability[] => {
    const capability = asRecord(item);
    if (
      !capability ||
      typeof capability.kind !== "string" ||
      typeof capability.name !== "string"
    ) {
      return [];
    }

    return [
      {
        kind: capability.kind,
        name: capability.name,
        description:
          typeof capability.description === "string" ? capability.description : "",
        registered: capability.registered === true,
        available: capability.available === true,
        availabilityDetail:
          typeof capability.availability_detail === "string"
            ? capability.availability_detail
            : "",
      },
    ];
  });
}

async function checkCapabilities(): Promise<{
  check: AgentApiDiagnosticCheck;
  capabilities: AgentApiCapability[];
}> {
  try {
    const { response, payload } = await readJsonEndpoint("/debug/capabilities");
    const body = asRecord(payload);
    const isValid = Array.isArray(body?.capabilities);
    return {
      check: {
        id: "capabilities",
        name: "Capability discovery",
        status: response.ok && isValid ? "healthy" : "unhealthy",
        detail:
          response.ok && isValid
            ? `Discovered ${normalizeCapabilities(payload).length} capabilities.`
            : `Capability discovery returned HTTP ${response.status} or an invalid response.`,
      },
      capabilities: response.ok && isValid ? normalizeCapabilities(payload) : [],
    };
  } catch {
    return {
      check: unavailableCheck("capabilities", "Capability discovery"),
      capabilities: [],
    };
  }
}

export async function getAgentApiDiagnostics(): Promise<AgentApiDiagnostics> {
  const baseUrl = getAgentApiBaseUrl();
  const [health, readiness, capabilityResult] = await Promise.all([
    checkHealth(),
    checkReadiness(),
    checkCapabilities(),
  ]);

  return {
    baseUrl: baseUrl.origin,
    checks: [health, readiness, capabilityResult.check],
    capabilities: capabilityResult.capabilities,
  };
}

export async function startSyntheticCatalogRun(): Promise<Response> {
  const readiness = await checkReadiness();
  if (readiness.status !== "healthy") {
    throw new IntegrationAdapterError(
      readiness.detail || "The Agent API is not ready to run the synthetic check.",
      503,
    );
  }

  const threadId = randomUUID();
  const runId = randomUUID();
  const messageId = randomUUID();
  const response = await agentApiFetch("/debug/workbench-run", {
    method: "POST",
    headers: { Accept: "text/event-stream" },
    body: JSON.stringify({
      threadId,
      runId,
      protocolVersion: "1.0",
      messages: [
        {
          id: messageId,
          role: "user",
          content: AGENT_API_SMOKE_PROMPT,
        },
      ],
      tools: [],
      context: [],
    }),
  });

  if (!response.ok || !response.body) {
    throw new IntegrationAdapterError(
      `The Agent API rejected the synthetic verification run (HTTP ${response.status}).`,
      response.status >= 400 && response.status < 500 ? response.status : 502,
    );
  }

  return new Response(response.body, {
    status: response.status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": response.headers.get("content-type") ?? "text/event-stream",
      "X-Accel-Buffering": "no",
    },
  });
}
