import { agentUrl } from "@/lib/server/agentUrl";
import { forwardJsonResponse } from "@/lib/server/forwardJsonResponse";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  try {
    const response = await fetch(new URL("/saved-templates/render", agentUrl), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    return forwardJsonResponse(response, "Agent API");
  } catch {
    return Response.json(
      { error: "Could not reach the backend to render this template." },
      { status: 503 },
    );
  }
}
