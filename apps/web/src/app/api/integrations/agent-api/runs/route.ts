import { NextResponse } from "next/server";
import { z } from "zod";
import { integrationErrorResponse } from "@/lib/server/integrationErrorResponse";
import { startSyntheticCatalogRun } from "@/lib/server/integrations/agentApi/adapter";
import { isLocalDashboardRequest } from "@/lib/server/localDashboardRequest";

const runRequestSchema = z
  .object({ scenario: z.literal("synthetic-catalog") })
  .strict();

export async function POST(request: Request): Promise<Response> {
  if (!isLocalDashboardRequest(request)) {
    return NextResponse.json(
      { error: "The service workbench is available in local development only." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  if (!runRequestSchema.safeParse(body).success) {
    return NextResponse.json(
      { error: "Only the synthetic catalog verification scenario is supported." },
      { status: 400 },
    );
  }

  try {
    return await startSyntheticCatalogRun();
  } catch (error) {
    return integrationErrorResponse(
      error,
      "Could not start the synthetic Agent API verification run.",
    );
  }
}
