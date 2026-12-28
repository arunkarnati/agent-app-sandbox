import { z } from "zod";
import {
  callMcpTool,
  discoverMcpTools,
  McpToolNotFoundError,
} from "@/lib/server/mcpToolsClient";
import { isLocalDashboardRequest } from "@/lib/server/localDashboardRequest";

const toolCallSchema = z.object({
  name: z.string().min(1),
  arguments: z.record(z.string(), z.unknown()).default({}),
});

function unavailableResponse(error: unknown) {
  let message = "Could not reach Agent Tools MCP. Start the service and retry.";
  let status = 503;
  if (error instanceof McpToolNotFoundError) {
    message = error.message;
    status = 404;
  } else if (error instanceof TypeError && error.message === "fetch failed") {
    message =
      "Could not connect to Agent Tools MCP at http://127.0.0.1:8000/mcp. Start the service and refresh tool discovery.";
  } else {
    console.error("Agent Tools MCP request failed.", error);
  }

  return Response.json(
    { error: message },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request: Request) {
  if (!isLocalDashboardRequest(request)) {
    return Response.json(
      { error: "The MCP tools probe is available in local development only." },
      { status: 403 },
    );
  }

  try {
    const inventory = await discoverMcpTools();
    return Response.json(inventory, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return unavailableResponse(error);
  }
}

export async function POST(request: Request) {
  if (!isLocalDashboardRequest(request)) {
    return Response.json(
      { error: "The MCP tools probe is available in local development only." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Expected a JSON tool name and arguments object." },
      { status: 400 },
    );
  }

  const parsed = toolCallSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Provide a tool name and a JSON object of arguments." },
      { status: 400 },
    );
  }

  try {
    const result = await callMcpTool(parsed.data.name, parsed.data.arguments);
    return Response.json(
      { result },
      {
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    return unavailableResponse(error);
  }
}
