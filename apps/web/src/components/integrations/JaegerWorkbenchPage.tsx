"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ServiceDependencyControls } from "@/components/services/ServiceDependencyControls";
import { JaegerTraceDetailsPanel } from "@/components/integrations/JaegerTraceDetailsPanel";
import { JaegerTraceResultsPanel } from "@/components/integrations/JaegerTraceResultsPanel";
import type { SpanFilter } from "@/components/integrations/JaegerTraceDetailsPanel";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";
import { SERVICE_CATALOG } from "@/lib/services/serviceCatalog";
import type {
  JaegerSpan,
  JaegerTraceSummary,
} from "@/lib/integrations/traces/contracts";

const JAEGER_UI_ENDPOINT = SERVICE_CATALOG.find(({ id }) => id === "jaeger")?.endpoint;

export function JaegerWorkbenchPage() {
  const [services, setServices] = useState<string[]>([]);
  const [service, setService] = useState("");
  const [lookback, setLookback] = useState<number>(60);
  const [traces, setTraces] = useState<JaegerTraceSummary[]>([]);
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedTraceId, setSelectedTraceId] = useState("");
  const [spans, setSpans] = useState<JaegerSpan[]>([]);
  const [spanFilter, setSpanFilter] = useState<SpanFilter>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingTrace, setIsLoadingTrace] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);
  const [error, setError] = useState("");
  const [isClearing, setIsClearing] = useState(false);
  const [notice, setNotice] = useState("");

  function clearTraceResults(): void {
    setTraces([]);
    setSelectedTraceId("");
    setSpans([]);
    setHasSearched(false);
    setError("");
    setNotice("");
  }

  async function clearAllTraces(): Promise<void> {
    if (
      !window.confirm(
        "Clear all traces across ALL services? This restarts dashboard-managed Jaeger and permanently deletes its in-memory traces, regardless of the current filters.",
      )
    )
      return;

    setIsClearing(true);
    setError("");
    setNotice("");
    try {
      const body = await fetchJsonResponse<{ cleared?: boolean }>(
        "/api/integrations/traces/clear",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirmed: true }),
        },
        "Could not clear traces.",
      );
      if (body.cleared) {
        clearTraceResults();
        setServices([]);
        setService("");
        setErrorsOnly(false);
        setSpanFilter("all");
      }
      setNotice("All traces cleared. Jaeger restarted and is ready for new runs.");
      setIsLoading(true);
      setRefreshCount((current) => current + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not clear traces.");
    } finally {
      setIsClearing(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetchJsonResponse<{ services: string[] }>(
      "/api/integrations/traces/services",
      { cache: "no-store" },
      "Could not connect to Jaeger.",
    )
      .then((body) => {
        if (!active) return;
        const availableServices = body.services;
        setServices(availableServices);
        setService((current) =>
          availableServices.includes(current) ? current : (availableServices[0] ?? ""),
        );
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error ? cause.message : "Could not connect to Jaeger.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshCount]);

  const searchTraces = useCallback(async () => {
    if (!service) return;
    setIsSearching(true);
    setError("");
    setTraces([]);
    setSelectedTraceId("");
    setSpans([]);
    setHasSearched(true);
    try {
      const query = new URLSearchParams({ service, lookback: String(lookback) });
      const body = await fetchJsonResponse<{ traces: JaegerTraceSummary[] }>(
        `/api/integrations/traces/search?${query}`,
        { cache: "no-store" },
        "Could not search Jaeger traces.",
      );
      setTraces(body.traces);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not search Jaeger traces.",
      );
    } finally {
      setIsSearching(false);
    }
  }, [lookback, service]);

  async function selectTrace(traceId: string): Promise<void> {
    setSelectedTraceId(traceId);
    setSpans([]);
    setIsLoadingTrace(true);
    setError("");
    try {
      const body = await fetchJsonResponse<{ spans: JaegerSpan[] }>(
        `/api/integrations/traces/${encodeURIComponent(traceId)}`,
        { cache: "no-store" },
        "Could not load this trace.",
      );
      setSpans(body.spans);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load this trace.");
    } finally {
      setIsLoadingTrace(false);
    }
  }

  const selectedTrace = traces.find((trace) => trace.traceId === selectedTraceId);
  return (
    <section className="mt-8 space-y-6" aria-labelledby="jaeger-title">
      <header className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-indigo-700">
              Existing trace viewer
            </p>
            <h1
              id="jaeger-title"
              className="mt-1 text-2xl font-semibold text-slate-950"
            >
              Jaeger traces
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
              Browse traces grouped by probe or workflow, newest first in each group,
              then inspect their span order and timing. Expand Model output on a
              model-call span to see its generated text and tool-call arguments before
              application processing. This page does not run agents or create trace
              data.
            </p>
          </div>
          <Link
            href="/"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Open service dashboard
          </Link>
        </div>
        <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
          Model output requires opt-in content capture: set{" "}
          <code>OBSERVABILITY_CAPTURE_CONTENT=true</code> in the Agent API’s local env
          file, restart it, then run a synthetic prompt. This also records prompts and
          tool inputs/results in Jaeger. Existing traces cannot recover content that was
          not recorded. Traces clear when Jaeger stops.
        </div>
        <p className="mt-4 text-sm leading-6 text-slate-600">
          Jaeger must be running to browse stored traces; start it below. To create
          traces, set{" "}
          <code className="rounded bg-slate-100 px-1">OBSERVABILITY_ENABLED=true</code>{" "}
          in the participating services’ local env files and restart those services. See
          the{" "}
          <Link
            className="font-medium text-indigo-700 underline"
            href="/docs/local-observability.md"
          >
            local observability guide
          </Link>{" "}
          for the trace paths and restart list.
        </p>
      </header>

      <ServiceDependencyControls
        dependencies={[
          {
            serviceId: "jaeger",
            onRecovered: () => {
              setIsLoading(true);
              clearTraceResults();
              setRefreshCount((current) => current + 1);
            },
          },
        ]}
      />

      <section className="grid gap-6 xl:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.6fr)]">
        <JaegerTraceResultsPanel
          services={services}
          service={service}
          lookback={lookback}
          traces={traces}
          selectedTraceId={selectedTraceId}
          errorsOnly={errorsOnly}
          isLoading={isLoading}
          isSearching={isSearching}
          isLoadingTrace={isLoadingTrace}
          isClearing={isClearing}
          hasSearched={hasSearched}
          hasError={Boolean(error)}
          notice={notice}
          onServiceChange={(nextService) => {
            setService(nextService);
            clearTraceResults();
          }}
          onLookbackChange={(nextLookback) => {
            setLookback(nextLookback);
            clearTraceResults();
          }}
          onSearch={() => void searchTraces()}
          onRefreshServices={() => {
            setIsLoading(true);
            clearTraceResults();
            setRefreshCount((current) => current + 1);
          }}
          onClearTraces={() => void clearAllTraces()}
          onErrorsOnlyChange={(checked) => {
            setErrorsOnly(checked);
            if (checked && selectedTrace?.errorCount === 0) {
              setSelectedTraceId("");
              setSpans([]);
            }
          }}
          onSelectTrace={(traceId) => void selectTrace(traceId)}
        />
        <JaegerTraceDetailsPanel
          trace={selectedTrace}
          spans={spans}
          spanFilter={spanFilter}
          isLoadingTrace={isLoadingTrace}
          isClearing={isClearing}
          jaegerUiEndpoint={JAEGER_UI_ENDPOINT}
          onSpanFilterChange={setSpanFilter}
        />
      </section>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </p>
      )}
    </section>
  );
}
