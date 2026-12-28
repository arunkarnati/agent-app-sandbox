import type { BaseEvent } from "@ag-ui/client";

export const RUNTIME_BOUNDARY_PROBE_ID = "ag-ui-runtime-boundary";

export interface RuntimeBoundaryCapture {
  events: BaseEvent[];
  complete: boolean;
  error?: string;
}

type CaptureStore = Map<string, RuntimeBoundaryCapture>;
type CaptureGlobal = typeof globalThis & {
  __runtimeBoundaryCaptures?: CaptureStore;
};

const captureGlobal = globalThis as CaptureGlobal;
const captures = (captureGlobal.__runtimeBoundaryCaptures ??= new Map());
const MAX_CAPTURED_RUNS = 20;

export function beginRuntimeBoundaryCapture(runId: string) {
  captures.delete(runId);
  captures.set(runId, { events: [], complete: false });

  while (captures.size > MAX_CAPTURED_RUNS) {
    const oldestRunId = captures.keys().next().value;
    if (!oldestRunId) break;
    captures.delete(oldestRunId);
  }
}

export function appendRuntimeBoundaryEvent(runId: string, event: BaseEvent) {
  captures.get(runId)?.events.push(event);
}

export function finishRuntimeBoundaryCapture(runId: string, error?: string) {
  const capture = captures.get(runId);
  if (!capture) return;

  capture.complete = true;
  if (error) capture.error = error;
}

export function getRuntimeBoundaryCapture(runId: string) {
  return captures.get(runId);
}
