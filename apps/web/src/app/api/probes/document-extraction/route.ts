import { agentUrl } from "@/lib/server/agentUrl";
import { forwardJsonResponse } from "@/lib/server/forwardJsonResponse";

const MAX_PDF_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type")?.toLowerCase();
  if (contentType !== "application/pdf") {
    return Response.json(
      { error: "Choose a PDF file to extract." },
      { status: 415, headers: { "Cache-Control": "no-store" } },
    );
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > MAX_PDF_BYTES) {
    return Response.json(
      { error: "PDF files must be 5 MiB or smaller." },
      { status: 413, headers: { "Cache-Control": "no-store" } },
    );
  }

  const chunks: Uint8Array[] = [];
  const reader = request.body?.getReader();
  let size = 0;
  try {
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_PDF_BYTES) {
        await reader.cancel();
        return Response.json(
          { error: "PDF files must be 5 MiB or smaller." },
          { status: 413, headers: { "Cache-Control": "no-store" } },
        );
      }
      chunks.push(value);
    }
  } catch {
    return Response.json(
      { error: "Could not read the PDF upload. Choose the file again and retry." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const response = await fetch(new URL("/probes/document-extraction", agentUrl), {
      method: "POST",
      headers: { "Content-Type": "application/pdf" },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(120_000),
    });
    return forwardJsonResponse(response, "Agent API", {
      "Cache-Control": "no-store",
    });
  } catch {
    return Response.json(
      { error: "Start the Agent API and confirm the configured model is available." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
