import "server-only";
import { SERVICE_CATALOG } from "@/lib/services/serviceCatalog";
import { fetchServiceRequest } from "@/lib/server/integrations/serviceFetch";
import { IntegrationAdapterError } from "@/lib/server/integrations/connectionConfig";
import { getModelOutput } from "@/lib/integrations/traces/modelOutput";
import { getTraceSummaries } from "@/lib/integrations/traces/traceSummaries";
import type {
  JaegerSpan,
  JaegerTraceSummary,
} from "@/lib/integrations/traces/contracts";

type JsonRecord = Record<string, unknown>;
const TRACE_SEARCH_LIMIT = 100;

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" ? (value as JsonRecord) : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function jaegerUrl(path: string): string {
  const service = SERVICE_CATALOG.find(({ id }) => id === "jaeger");
  if (!service) throw new Error("Jaeger is missing from the service catalog.");
  return new URL(path, service.endpoint).toString();
}

async function queryJaeger(path: string): Promise<unknown> {
  let response: Response;
  try {
    response = await fetchServiceRequest(jaegerUrl(path), {}, { timeoutMs: 8_000 });
  } catch {
    throw new IntegrationAdapterError(
      "Jaeger is not responding. Start it using Required services on the traces page and try again.",
      503,
    );
  }
  if (!response.ok) {
    throw new IntegrationAdapterError(
      `Jaeger returned HTTP ${response.status}. Check Required services on the traces page.`,
      502,
    );
  }
  try {
    return await response.json();
  } catch {
    throw new IntegrationAdapterError("Jaeger returned an unreadable response.", 502);
  }
}

function resultOf(value: unknown): JsonRecord {
  const record = asRecord(value);
  if (record.error) {
    const message = asRecord(record.error).message;
    throw new IntegrationAdapterError(
      typeof message === "string"
        ? `Jaeger query failed: ${message}`
        : "Jaeger query failed.",
      502,
    );
  }
  return asRecord(record.result ?? value);
}

export async function getJaegerServices(): Promise<string[]> {
  const result = resultOf(await queryJaeger("/api/v3/services"));
  return asArray(result.services).filter(
    (service): service is string => typeof service === "string",
  );
}

export async function searchJaegerTraces(
  service: string,
  lookbackMinutes: number,
): Promise<JaegerTraceSummary[]> {
  const end = new Date();
  const start = new Date(end.getTime() - lookbackMinutes * 60_000);
  const query = new URLSearchParams({
    "query.serviceName": service,
    "query.startTimeMin": start.toISOString(),
    "query.startTimeMax": end.toISOString(),
    "query.searchDepth": String(TRACE_SEARCH_LIMIT),
  });
  // Jaeger's summary endpoint omits custom workflow attributes. Derive only the
  // browser's allowlisted summary fields from one bounded trace query.
  return getTraceSummaries(
    resultOf(await queryJaeger(`/api/v3/traces?${query}`)),
  ).slice(0, TRACE_SEARCH_LIMIT);
}

export async function getJaegerTrace(traceId: string): Promise<JaegerSpan[]> {
  const response = resultOf(
    await queryJaeger(`/api/v3/traces/${encodeURIComponent(traceId)}`),
  );
  const spans: JaegerSpan[] = [];
  for (const resourceSpanValue of asArray(response.resourceSpans)) {
    const resourceSpan = asRecord(resourceSpanValue);
    const resourceAttributes = asArray(asRecord(resourceSpan.resource).attributes);
    const serviceName = resourceAttributes
      .map((value) => asRecord(value))
      .find((attribute) => attribute.key === "service.name")?.value;
    const resolvedService = asRecord(serviceName).stringValue;
    for (const scopeSpanValue of asArray(resourceSpan.scopeSpans)) {
      for (const spanValue of asArray(asRecord(scopeSpanValue).spans)) {
        const span = asRecord(spanValue);
        const start = Number(span.startTimeUnixNano ?? 0);
        const end = Number(span.endTimeUnixNano ?? 0);
        const status = asRecord(span.status);
        spans.push({
          spanId: typeof span.spanId === "string" ? span.spanId : "",
          parentSpanId: typeof span.parentSpanId === "string" ? span.parentSpanId : "",
          serviceName:
            typeof resolvedService === "string" ? resolvedService : "Unknown service",
          name: typeof span.name === "string" ? span.name : "Unnamed span",
          kind: typeof span.kind === "string" ? span.kind : "",
          startTime: String(span.startTimeUnixNano ?? "0"),
          durationNanos: String(end >= start ? end - start : 0),
          status: typeof status.code === "string" ? status.code : "UNSET",
          modelOutput: getModelOutput(span.attributes),
        });
      }
    }
  }
  return spans.sort((left, right) => Number(left.startTime) - Number(right.startTime));
}
