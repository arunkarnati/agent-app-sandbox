import { isLocalDashboardRequest } from "@/lib/server/localDashboardRequest";
import { clearJaegerTraces } from "@/lib/server/integrations/traces/traceStoreLifecycle";

export async function POST(request: Request): Promise<Response> {
  if (!isLocalDashboardRequest(request)) {
    return Response.json(
      { error: "Trace controls are available in local development only." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Expected confirmation." }, { status: 400 });
  }
  if (
    !body ||
    typeof body !== "object" ||
    !("confirmed" in body) ||
    body.confirmed !== true
  ) {
    return Response.json({ error: "Confirm clearing all traces." }, { status: 400 });
  }

  const result = await clearJaegerTraces();
  let status = 409;
  if (result.ready) status = 200;
  else if (result.cleared) status = 503;
  return Response.json(result, { status });
}
