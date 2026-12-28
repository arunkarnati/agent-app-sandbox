import { NextResponse } from "next/server";
import { integrationErrorResponse } from "@/lib/server/integrationErrorResponse";
import { getAgentApiDiagnostics } from "@/lib/server/integrations/agentApi/adapter";
import { isLocalDashboardRequest } from "@/lib/server/localDashboardRequest";

export async function GET(request: Request): Promise<NextResponse> {
  if (!isLocalDashboardRequest(request)) {
    return NextResponse.json(
      { error: "The service workbench is available in local development only." },
      { status: 403 },
    );
  }

  try {
    return NextResponse.json(await getAgentApiDiagnostics());
  } catch (error) {
    return integrationErrorResponse(
      error,
      "Could not inspect the configured Agent API.",
    );
  }
}
