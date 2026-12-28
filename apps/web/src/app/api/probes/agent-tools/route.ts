import { agentUrl } from "@/lib/server/agentUrl";
import { forwardJsonResponse } from "@/lib/server/forwardJsonResponse";
import { postAgentDeveloperTool } from "@/lib/server/postAgentDeveloperTool";

export async function GET() {
  try {
    const response = await fetch(new URL("/debug/agent-tools", agentUrl), {
      cache: "no-store",
    });
    return forwardJsonResponse(response, "Agent API", {
      "Cache-Control": "no-store",
    });
  } catch {
    return Response.json(
      { error: "Start the Agent API to load its agent and tool catalog." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST(request: Request) {
  return postAgentDeveloperTool(
    request,
    "/debug/agent-tools/invoke",
    "Start the Agent API to invoke a tool.",
  );
}
