import type { JaegerTraceSummary } from "./contracts";
import { getTraceWorkflow, TRACE_WORKFLOW_ATTRIBUTE } from "./workflows";

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function getTraceSummaries(data: unknown): JaegerTraceSummary[] {
  const traces = new Map<
    string,
    { summary: JaegerTraceSummary; start: number; end: number }
  >();
  for (const value of asArray(asRecord(data).resourceSpans)) {
    const resource = asRecord(value);
    const serviceAttribute = asArray(asRecord(resource.resource).attributes)
      .map(asRecord)
      .find((attribute) => attribute.key === "service.name");
    const serviceValue = asRecord(serviceAttribute?.value).stringValue;
    const service = typeof serviceValue === "string" ? serviceValue : "Unknown service";
    for (const scope of asArray(resource.scopeSpans)) {
      for (const value of asArray(asRecord(scope).spans)) {
        const span = asRecord(value);
        const traceId = span.traceId;
        if (
          typeof traceId !== "string" ||
          !/^(?:[\da-f]{16}|[\da-f]{32})$/i.test(traceId)
        )
          continue;
        const start = Number(span.startTimeUnixNano ?? 0);
        const end = Number(span.endTimeUnixNano ?? 0);
        if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
        const name = typeof span.name === "string" ? span.name : "Unnamed span";
        let entry = traces.get(traceId);
        if (!entry) {
          entry = {
            start,
            end,
            summary: {
              traceId,
              startTime: "",
              durationNanos: "0",
              rootServiceName: service,
              rootSpanName: name,
              spanCount: 0,
              errorCount: 0,
              workflow: null,
            },
          };
          traces.set(traceId, entry);
        }
        entry.start = Math.min(entry.start, start);
        entry.end = Math.max(entry.end, end);
        entry.summary.spanCount++;
        const status = asRecord(span.status).code;
        if (status === "STATUS_CODE_ERROR" || status === "ERROR" || status === 2) {
          entry.summary.errorCount++;
        }
        if (!span.parentSpanId || /^0+$/.test(String(span.parentSpanId))) {
          entry.summary.rootServiceName = service;
          entry.summary.rootSpanName = name;
        }
        const workflowAttribute = asArray(span.attributes)
          .map(asRecord)
          .find((attribute) => attribute.key === TRACE_WORKFLOW_ATTRIBUTE);
        const workflowId = asRecord(workflowAttribute?.value).stringValue;
        const workflow =
          typeof workflowId === "string" ? getTraceWorkflow(workflowId) : null;
        if (
          workflow &&
          (!entry.summary.workflow || entry.summary.workflow.id === "mcp-run-agent")
        ) {
          entry.summary.workflow = workflow;
        }
      }
    }
  }
  return [...traces.values()]
    .sort(
      (a, b) => b.start - a.start || a.summary.traceId.localeCompare(b.summary.traceId),
    )
    .map(({ summary, start, end }) => ({
      ...summary,
      startTime: start > 0 ? new Date(start / 1_000_000).toISOString() : "",
      durationNanos: String(Math.max(0, end - start)),
    }));
}
