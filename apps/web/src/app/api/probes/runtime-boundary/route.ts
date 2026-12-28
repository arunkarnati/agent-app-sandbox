import { getRuntimeBoundaryCapture } from "@/lib/probes/runtimeBoundaryCapture";

export function GET(request: Request) {
  const runId = new URL(request.url).searchParams.get("runId");
  if (!runId || runId.length > 128) {
    return Response.json({ error: "A valid runId is required." }, { status: 400 });
  }

  return Response.json(getRuntimeBoundaryCapture(runId) ?? null, {
    headers: { "Cache-Control": "no-store" },
  });
}
