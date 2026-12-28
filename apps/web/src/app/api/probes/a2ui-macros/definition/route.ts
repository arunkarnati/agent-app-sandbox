import { agentUrl } from "@/lib/server/agentUrl";
import { forwardJsonResponse } from "@/lib/server/forwardJsonResponse";

export async function GET() {
  try {
    const response = await fetch(new URL("/debug/a2ui-macros-definition", agentUrl), {
      cache: "no-store",
    });

    return forwardJsonResponse(response, "Agent API", {
      "Cache-Control": "no-store",
    });
  } catch {
    return Response.json(
      { error: "Start the Agent API to load its macro definition." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
