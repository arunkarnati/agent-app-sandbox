import { NextResponse } from "next/server";
import { getJaegerTrace } from "@/lib/server/integrations/traces/adapter";
import { integrationErrorResponse } from "@/lib/server/integrationErrorResponse";
import { isLocalDashboardRequest } from "@/lib/server/localDashboardRequest";
import { z } from "zod";

const TraceId = z.string().regex(/^(?:[0-9a-f]{16}|[0-9a-f]{32})$/i);

interface TraceRouteProps {
  params: Promise<{ traceId: string }>;
}

export async function GET(
  request: Request,
  { params }: TraceRouteProps,
): Promise<NextResponse> {
  if (!isLocalDashboardRequest(request)) {
    return NextResponse.json(
      { error: "This workbench is available in local development only." },
      { status: 403 },
    );
  }
  const { traceId } = await params;
  if (!TraceId.safeParse(traceId).success) {
    return NextResponse.json(
      { error: "Trace ID must be 16 or 32 hexadecimal characters." },
      { status: 400 },
    );
  }
  try {
    return NextResponse.json({ spans: await getJaegerTrace(traceId) });
  } catch (error) {
    return integrationErrorResponse(error, "Could not load the selected trace.");
  }
}
