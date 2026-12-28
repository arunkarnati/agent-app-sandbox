import { NextResponse } from "next/server";
import { searchJaegerTraces } from "@/lib/server/integrations/traces/adapter";
import { integrationErrorResponse } from "@/lib/server/integrationErrorResponse";
import { isLocalDashboardRequest } from "@/lib/server/localDashboardRequest";
import { z } from "zod";

const TraceSearchQuery = z.object({
  service: z.string().trim().min(1).max(200),
  lookback: z.enum(["15", "60", "360", "1440"]).transform(Number),
});

export async function GET(request: Request): Promise<NextResponse> {
  if (!isLocalDashboardRequest(request)) {
    return NextResponse.json(
      { error: "This workbench is available in local development only." },
      { status: 403 },
    );
  }
  const params = new URL(request.url).searchParams;
  const query = TraceSearchQuery.safeParse({
    service: params.get("service"),
    lookback: params.get("lookback"),
  });
  if (!query.success) {
    return NextResponse.json(
      { error: "Choose a service and supported time range." },
      { status: 400 },
    );
  }
  try {
    return NextResponse.json({
      traces: await searchJaegerTraces(query.data.service, query.data.lookback),
    });
  } catch (error) {
    return integrationErrorResponse(error, "Could not search Jaeger traces.");
  }
}
