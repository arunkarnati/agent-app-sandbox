import { agentUrl } from "@/lib/server/agentUrl";
import { forwardJsonResponse } from "@/lib/server/forwardJsonResponse";

export async function GET() {
  try {
    const response = await fetch(
      new URL("/debug/authored-template-sources", agentUrl),
      { cache: "no-store" },
    );

    return forwardJsonResponse(response, "Agent API", {
      "Cache-Control": "no-store",
    });
  } catch {
    return Response.json(
      { error: "Start the backend to load authored template sources." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
