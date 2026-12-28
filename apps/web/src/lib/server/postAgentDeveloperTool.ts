import { agentUrl } from "./agentUrl";

export async function postAgentDeveloperTool(
  request: Request,
  toolPath: string,
  unavailableMessage: string,
) {
  try {
    const body: unknown = await request.json();
    const response = await fetch(new URL(toolPath, agentUrl), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const result: unknown = await response.json();

    return Response.json(result, {
      status: response.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json(
      { error: unavailableMessage },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
