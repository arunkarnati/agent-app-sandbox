import { NextResponse } from "next/server";
import { z } from "zod";
import { getJaegerTrace } from "@/lib/server/integrations/traces/adapter";
import { integrationErrorResponse } from "@/lib/server/integrationErrorResponse";
import { isLocalDashboardRequest } from "@/lib/server/localDashboardRequest";

const TraceId = z.string().regex(/^(?:[\da-f]{16}|[\da-f]{32})$/i);

export async function GET(
  request: Request,
  { params }: { params: Promise<{ traceId: string }> },
): Promise<NextResponse> {
  if (!isLocalDashboardRequest(request)) {
    return NextResponse.json(
      { error: "This walkthrough is available in local development only." },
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
    const spans = await getJaegerTrace(traceId);
    return NextResponse.json({
      spans: spans.map(({ spanId, parentSpanId, serviceName, name }) => ({
        spanId,
        parentSpanId,
        serviceName,
        name,
      })),
    });
  } catch (error) {
    return integrationErrorResponse(error, "Could not query the MCP run_agent trace.");
  }
}
