import type { BaseEvent, HttpAgentFetchFn } from "@ag-ui/client";
import {
  appendRuntimeBoundaryEvent,
  beginRuntimeBoundaryCapture,
  finishRuntimeBoundaryCapture,
} from "@/lib/probes/runtimeBoundaryCapture";

function getCapturedRunId(requestInit: RequestInit) {
  if (typeof requestInit.body !== "string") return undefined;

  try {
    const input = JSON.parse(requestInit.body) as { runId?: unknown };

    if (typeof input.runId === "string") {
      return input.runId;
    }
  } catch {
    return undefined;
  }
}

function recordSseFrame(frame: string, runId: string) {
  const data = frame
    .split(/\r?\n/)
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trimStart())
    .join("\n");

  if (!data || data === "[DONE]") return;

  try {
    const event = JSON.parse(data) as BaseEvent;
    if (typeof event.type === "string") {
      appendRuntimeBoundaryEvent(runId, event);
    }
  } catch {
    // Ignore non-JSON SSE frames while leaving the stream untouched for the runtime.
  }
}

function captureSseStream(stream: ReadableStream<Uint8Array>, runId: string) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });

        const frames = buffer.split(/\r?\n\r?\n/);
        buffer = frames.pop() ?? "";
        for (const frame of frames) recordSseFrame(frame, runId);

        if (value) controller.enqueue(value);
        if (done) {
          if (buffer.trim()) recordSseFrame(buffer, runId);
          finishRuntimeBoundaryCapture(runId);
          reader.releaseLock();
          controller.close();
        }
      } catch (error) {
        finishRuntimeBoundaryCapture(
          runId,
          error instanceof Error
            ? error.message
            : "Could not capture the upstream stream.",
        );
        reader.releaseLock();
        controller.error(error);
      }
    },
    async cancel(reason) {
      finishRuntimeBoundaryCapture(runId, "The downstream stopped reading the stream.");
      try {
        await reader.cancel(reason);
      } finally {
        reader.releaseLock();
      }
    },
  });
}

export const captureRuntimeBoundaryFetch: HttpAgentFetchFn = async (
  url,
  requestInit,
) => {
  const runId = getCapturedRunId(requestInit);
  if (!runId) return fetch(url, requestInit);

  beginRuntimeBoundaryCapture(runId);

  let response: Response;
  try {
    response = await fetch(url, requestInit);
  } catch (error) {
    finishRuntimeBoundaryCapture(
      runId,
      error instanceof Error ? error.message : "The upstream request failed.",
    );
    throw error;
  }

  if (!response.body) {
    finishRuntimeBoundaryCapture(runId);
    return response;
  }

  return new Response(captureSseStream(response.body, runId), {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
};
