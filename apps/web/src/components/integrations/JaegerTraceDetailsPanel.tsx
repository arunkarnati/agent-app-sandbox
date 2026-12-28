import type {
  JaegerSpan,
  JaegerTraceSummary,
} from "@/lib/integrations/traces/contracts";
import { formatDuration } from "@/components/integrations/jaegerTraceFormatting";

export type SpanFilter = "all" | "model-calls" | "captured-output";

type JaegerTraceDetailsPanelProps = {
  trace: JaegerTraceSummary | undefined;
  spans: JaegerSpan[];
  spanFilter: SpanFilter;
  isLoadingTrace: boolean;
  isClearing: boolean;
  jaegerUiEndpoint: string | undefined;
  onSpanFilterChange: (filter: SpanFilter) => void;
};

export function JaegerTraceDetailsPanel({
  trace,
  spans,
  spanFilter,
  isLoadingTrace,
  isClearing,
  jaegerUiEndpoint,
  onSpanFilterChange,
}: JaegerTraceDetailsPanelProps) {
  const modelCallCount = spans.filter((span) => span.modelOutput).length;
  const filteredSpans = spans.filter((span) => {
    if (spanFilter === "model-calls") return Boolean(span.modelOutput);
    if (spanFilter === "captured-output") {
      return span.modelOutput?.status === "captured";
    }
    return true;
  });

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Trace spans</h2>
          {trace && (
            <p className="mt-1 break-all font-mono text-xs text-slate-500">
              {trace.traceId}
            </p>
          )}
        </div>
        {trace && jaegerUiEndpoint && (
          <a
            href={new URL(`/trace/${trace.traceId}`, jaegerUiEndpoint).toString()}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-medium text-indigo-700 underline"
          >
            Open in Jaeger UI
          </a>
        )}
      </div>
      {!trace && (
        <p className="mt-5 text-sm text-slate-600">
          Choose a trace to see its spans in start-time order.
        </p>
      )}
      {trace && isLoadingTrace && (
        <p role="status" className="mt-5 text-sm text-slate-600">
          Loading trace spans…
        </p>
      )}
      {trace && !isLoadingTrace && spans.length === 0 && (
        <p className="mt-5 text-sm text-slate-600">
          No span details were returned for this trace.
        </p>
      )}
      {trace && !isLoadingTrace && spans.length > 0 && (
        <p className="mt-3 text-sm text-slate-600">
          {modelCallCount > 0
            ? `${modelCallCount} model-call spans. Expand Model output below to inspect each call separately, including calls made by subagents.`
            : "This trace contains no model-call spans. Select a trace from a run that called the model."}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label
          htmlFor="jaeger-span-filter"
          className="text-sm font-medium text-slate-700"
        >
          Show
        </label>
        <select
          id="jaeger-span-filter"
          value={spanFilter}
          onChange={(event) => onSpanFilterChange(event.target.value as SpanFilter)}
          disabled={!trace || isLoadingTrace || isClearing || spans.length === 0}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-50"
        >
          <option value="all">All spans</option>
          <option value="model-calls">Model calls</option>
          <option value="captured-output">Captured model output</option>
        </select>
        {trace && !isLoadingTrace && spans.length > 0 && (
          <span role="status" className="text-xs text-slate-500">
            Showing {filteredSpans.length} of {spans.length} spans
          </span>
        )}
      </div>
      {trace && !isLoadingTrace && spans.length > 0 && filteredSpans.length === 0 ? (
        <p className="mt-4 text-sm text-slate-600">
          No spans match this filter. Choose All spans to see the full trace.
        </p>
      ) : null}
      <ol className="mt-4 space-y-2">
        {filteredSpans.map((span) => (
          <li key={span.spanId} className="rounded-lg border border-slate-200 p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-medium text-slate-900">{span.name}</span>
              <span className="text-xs text-slate-600">
                {formatDuration(span.durationNanos)}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
              <span>{span.serviceName}</span>
              <span>{span.kind}</span>
              <span>Status: {span.status}</span>
            </div>
            <div className="mt-2 break-all font-mono text-[11px] text-slate-500">
              Span {span.spanId}
              {span.parentSpanId ? ` · parent ${span.parentSpanId}` : " · root span"}
            </div>
            {span.modelOutput && (
              <details className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3">
                <summary className="cursor-pointer break-words text-sm font-semibold text-indigo-950">
                  Model output · {span.modelOutput.model}
                  <span className="ml-2 font-normal text-slate-600">
                    {span.modelOutput.status === "captured"
                      ? `${span.modelOutput.parts.length} parts`
                      : "Content unavailable"}
                  </span>
                </summary>
                {span.modelOutput.status === "not-recorded" && (
                  <p className="mt-3 text-sm text-slate-600">
                    No text or tool-call arguments were captured for this call. Enable
                    content capture, restart the Agent API, and run a new synthetic
                    prompt.
                  </p>
                )}
                {span.modelOutput.status === "unreadable" && (
                  <p className="mt-3 text-sm text-amber-900">
                    Recorded model output could not be decoded. Open this trace in
                    Jaeger UI to inspect the original span.
                  </p>
                )}
                {span.modelOutput.parts.map((part, index) => (
                  <section key={index} className="mt-3 min-w-0">
                    <h3 className="break-words text-xs font-semibold text-slate-700">
                      {part.type === "text"
                        ? "Generated text"
                        : `Tool call: ${part.name}`}
                    </h3>
                    {part.type === "tool-call" && part.callId && (
                      <p className="mt-1 break-all font-mono text-[11px] text-slate-500">
                        {part.callId}
                      </p>
                    )}
                    <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-md border border-slate-200 bg-white p-3 text-xs leading-5 text-slate-900">
                      {part.type === "text"
                        ? part.text
                        : (part.arguments ?? "Arguments were not recorded.")}
                    </pre>
                  </section>
                ))}
              </details>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
