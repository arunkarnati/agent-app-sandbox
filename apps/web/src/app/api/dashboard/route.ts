import { connection } from "next/server";
import { SERVICE_CATALOG } from "@/lib/services/serviceCatalog";
import { getManagedService } from "@/lib/server/serviceManager";
import { checkServiceHealth } from "@/lib/server/serviceHealth";

interface AgentTool {
  name: string;
  description: string;
}

async function loadAgentTools(reachable: boolean): Promise<{
  tools: AgentTool[];
  error?: string;
}> {
  if (!reachable) {
    return { tools: [] };
  }

  try {
    const response = await fetch("http://127.0.0.1:8003/debug/tools", {
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    const body = (await response.json()) as {
      tools?: AgentTool[];
      detail?: string;
    };

    if (!response.ok) {
      return {
        tools: [],
        error: body.detail ?? `Agent API returned HTTP ${response.status}.`,
      };
    }

    return { tools: body.tools ?? [] };
  } catch {
    return { tools: [], error: "Could not load the Agent API tool inventory." };
  }
}

export async function GET() {
  await connection();

  const states = await Promise.all(
    SERVICE_CATALOG.map(async (service) => {
      const managed = await getManagedService(service.id);
      const health = await checkServiceHealth(service.id, managed.reachable);
      return [service.id, { ...managed, checks: health.checks }, health] as const;
    }),
  );
  const serviceStates = Object.fromEntries(states.map(([id, state]) => [id, state]));
  const healthByService = Object.fromEntries(
    states.map(([id, _state, health]) => [id, health]),
  );
  const agentTools = await loadAgentTools(serviceStates["agent-api"].reachable);
  const mcpTools = healthByService["agent-tools-mcp"];

  return Response.json(
    {
      services: serviceStates,
      agentTools,
      mcpTools: {
        tools: mcpTools.mcpTools,
        ...(mcpTools.mcpToolsError ? { error: mcpTools.mcpToolsError } : {}),
      },
      checkedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
