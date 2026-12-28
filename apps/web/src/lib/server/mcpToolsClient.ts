import "server-only";

import type { Client } from "@modelcontextprotocol/client";
import { SERVICE_CATALOG } from "@/lib/services/serviceCatalog";
import { withMcpStreamableHttpClient } from "@/lib/server/transports/mcpStreamableHttp";

const MCP_CLIENT_VERSION = "0.1.0";
const AGENT_RUN_TIMEOUT_MS = 190_000;

export class McpToolNotFoundError extends Error {}

function getMcpEndpoint(): URL {
  const service = SERVICE_CATALOG.find((item) => item.id === "agent-tools-mcp");
  if (!service) {
    throw new Error("The Agent Tools MCP endpoint is not configured.");
  }

  return new URL(service.endpoint);
}

function withMcpClient<T>(operation: (client: Client) => Promise<T>) {
  return withMcpStreamableHttpClient(
    getMcpEndpoint(),
    { name: "agent-stack-sandbox-web-probe", version: MCP_CLIENT_VERSION },
    operation,
  );
}

export async function discoverMcpTools() {
  return withMcpClient(async (client) => {
    const { tools } = await client.listTools();
    return {
      server: client.getServerVersion(),
      instructions: client.getInstructions(),
      tools,
    };
  });
}

export async function callMcpTool(name: string, args: Record<string, unknown>) {
  return withMcpClient(async (client) => {
    const { tools } = await client.listTools();
    if (!tools.some((tool) => tool.name === name)) {
      throw new McpToolNotFoundError(
        `The MCP server does not advertise the “${name}” tool. Refresh discovery and choose an available tool.`,
      );
    }

    return client.callTool(
      { name, arguments: args },
      { timeout: AGENT_RUN_TIMEOUT_MS },
    );
  });
}
