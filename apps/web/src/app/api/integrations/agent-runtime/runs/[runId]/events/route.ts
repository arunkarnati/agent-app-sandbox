import { NextResponse } from "next/server";
import { integrationErrorResponse } from "@/lib/server/integrationErrorResponse";
import { isLocalDashboardRequest } from "@/lib/server/localDashboardRequest";
import { streamConfiguredRunEvents } from "@/lib/server/integrations/agentRuntime/workbench";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ runId: string }> },
): Promise<Response> {
  if (!isLocalDashboardRequest(request)) {
    return NextResponse.json(
      { error: "The service workbench is available in local development only." },
      { status: 403 },
    );
  }

  const { runId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(runId)) {
    return NextResponse.json({ error: "Invalid run identifier." }, { status: 400 });
  }

  try {
    return await streamConfiguredRunEvents(runId);
  } catch (error) {
    return integrationErrorResponse(
      error,
      "Could not stream events from the configured DEV agent runtime.",
    );
  }
}
