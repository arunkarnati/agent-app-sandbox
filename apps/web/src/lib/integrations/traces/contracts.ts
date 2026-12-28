import type { TraceWorkflow } from "./workflows";

export interface JaegerTraceSummary {
  traceId: string;
  startTime: string;
  durationNanos: string;
  rootServiceName: string;
  rootSpanName: string;
  spanCount: number;
  errorCount: number;
  workflow: TraceWorkflow | null;
}

export interface JaegerSpan {
  spanId: string;
  parentSpanId: string;
  serviceName: string;
  name: string;
  kind: string;
  startTime: string;
  durationNanos: string;
  status: string;
  modelOutput: JaegerModelOutput | null;
}

export type JaegerModelOutputPart =
  | { type: "text"; text: string }
  | { type: "tool-call"; name: string; callId: string; arguments: string | null };

export interface JaegerModelOutput {
  model: string;
  status: "captured" | "not-recorded" | "unreadable";
  parts: JaegerModelOutputPart[];
}
