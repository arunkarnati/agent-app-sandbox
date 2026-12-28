import "server-only";
import { NextResponse } from "next/server";
import { IntegrationAdapterError } from "@/lib/server/integrations/connectionConfig";

export function integrationErrorResponse(
  error: unknown,
  fallbackMessage: string,
  extra: Record<string, unknown> = {},
): NextResponse {
  if (error instanceof IntegrationAdapterError) {
    return NextResponse.json(
      { ...extra, error: error.message },
      { status: error.statusCode },
    );
  }

  console.error(fallbackMessage, error);
  return NextResponse.json({ ...extra, error: fallbackMessage }, { status: 502 });
}
