import { NextResponse } from "next/server";
import { getJaegerServices } from "@/lib/server/integrations/traces/adapter";
import { integrationErrorResponse } from "@/lib/server/integrationErrorResponse";
import { isLocalDashboardRequest } from "@/lib/server/localDashboardRequest";

export async function GET(request: Request): Promise<NextResponse> {
  if (!isLocalDashboardRequest(request)) {
    return NextResponse.json(
      { error: "This workbench is available in local development only." },
      { status: 403 },
    );
  }
  try {
    return NextResponse.json({ services: await getJaegerServices() });
  } catch (error) {
    return integrationErrorResponse(error, "Could not query Jaeger services.");
  }
}
