import type { JaegerTraceSummary } from "@/lib/integrations/traces/contracts";
import {
  formatDuration,
  formatTimestamp,
} from "@/components/integrations/jaegerTraceFormatting";

const LOOKBACK_OPTIONS = [
  { value: 15, label: "Last 15 minutes" },
  { value: 60, label: "Last hour" },
  { value: 360, label: "Last 6 hours" },
  { value: 1440, label: "Last 24 hours" },
] as const;

type JaegerTraceResultsPanelProps = {
  services: string[];
  service: string;
  lookback: number;
  traces: JaegerTraceSummary[];
  selectedTraceId: string;
  errorsOnly: boolean;
  isLoading: boolean;
  isSearching: boolean;
  isLoadingTrace: boolean;
  isClearing: boolean;
  hasSearched: boolean;
  hasError: boolean;
  notice: string;
  onServiceChange: (service: string) => void;
  onLookbackChange: (lookback: number) => void;
  onSearch: () => void;
  onRefreshServices: () => void;
  onClearTraces: () => void;
  onErrorsOnlyChange: (checked: boolean) => void;
  onSelectTrace: (traceId: string) => void;
};

export function JaegerTraceResultsPanel({
  services,
  service,
  lookback,
  traces,
  selectedTraceId,
  errorsOnly,
  isLoading,
  isSearching,
  isLoadingTrace,
  isClearing,
  hasSearched,
  hasError,
  notice,
  onServiceChange,
  onLookbackChange,
  onSearch,
  onRefreshServices,
  onClearTraces,
  onErrorsOnlyChange,
  onSelectTrace,
}: JaegerTraceResultsPanelProps) {
  const visibleTraces = traces
    .filter((trace) => !errorsOnly || trace.errorCount > 0)
    .sort((a, b) => (Date.parse(b.startTime) || 0) - (Date.parse(a.startTime) || 0));
  const traceGroups = new Map<
    string,
    { label: string; traces: JaegerTraceSummary[] }
  >();
  for (const trace of visibleTraces) {
    const key = trace.workflow?.id ?? "unlabeled";
    let group = traceGroups.get(key);
    if (!group) {
      group = { label: trace.workflow?.label ?? "Unlabeled traces", traces: [] };
      traceGroups.set(key, group);
    }
    group.traces.push(trace);
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Search traces</h2>
        <button
          type="button"
          onClick={onRefreshServices}
          disabled={isLoading || isSearching || isLoadingTrace || isClearing}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50 disabled:opacity-50"
        >
          Refresh services
        </button>
      </div>
      <button
        type="button"
        onClick={onClearTraces}
        disabled={isLoading || isSearching || isLoadingTrace || isClearing}
        className="mt-4 rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
      >
        {isClearing ? "Clearing traces…" : "Clear all traces"}
      </button>
      {notice && (
        <p role="status" className="mt-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}
      <label
        className="mt-4 block text-sm font-medium text-slate-700"
        htmlFor="jaeger-service"
      >
        Service
      </label>
      <select
        id="jaeger-service"
        value={service}
        disabled={
          isLoading ||
          isSearching ||
          isLoadingTrace ||
          isClearing ||
          services.length === 0
        }
        onChange={(event) => onServiceChange(event.target.value)}
        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
      >
        {services.length === 0 && <option value="">No services found</option>}
        {services.map((name) => (
          <option value={name} key={name}>
            {name}
          </option>
        ))}
      </select>
      <label
        className="mt-4 block text-sm font-medium text-slate-700"
        htmlFor="jaeger-lookback"
      >
        Time range
      </label>
      <select
        id="jaeger-lookback"
        value={lookback}
        onChange={(event) => onLookbackChange(Number(event.target.value))}
        disabled={isSearching || isLoadingTrace || isClearing}
        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
      >
        {LOOKBACK_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={onSearch}
        disabled={!service || isSearching || isLoadingTrace || isClearing}
        className="mt-4 w-full rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
      >
        {isSearching ? "Searching…" : "Search"}
      </button>
      <div className="mt-5 border-t border-slate-200 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-800">
            Results{" "}
            <span className="font-normal text-slate-500">
              ({visibleTraces.length} of {traces.length})
            </span>
          </h3>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={errorsOnly}
              disabled={isSearching || isLoadingTrace || isClearing}
              onChange={(event) => onErrorsOnlyChange(event.target.checked)}
              className="accent-indigo-700"
            />
            Errors only
          </label>
        </div>
        <div className="mt-3 max-h-[32rem] space-y-4 overflow-auto">
          {[...traceGroups].map(([key, group]) => (
            <section key={key} aria-labelledby={`trace-group-${key}`}>
              <h4
                id={`trace-group-${key}`}
                className="mb-2 text-sm font-semibold text-slate-700"
              >
                {group.label}{" "}
                <span className="font-normal text-slate-500">
                  ({group.traces.length})
                </span>
              </h4>
              <ul className="space-y-2">
                {group.traces.map((trace) => (
                  <li key={trace.traceId}>
                    <button
                      type="button"
                      onClick={() => onSelectTrace(trace.traceId)}
                      disabled={isLoadingTrace || isSearching || isClearing}
                      aria-pressed={selectedTraceId === trace.traceId}
                      className={`w-full rounded-lg border p-3 text-left ${selectedTraceId === trace.traceId ? "border-indigo-300 bg-indigo-50" : "border-slate-200 hover:border-indigo-200"}`}
                    >
                      <span className="block truncate text-sm font-semibold text-slate-900">
                        {trace.rootSpanName}
                      </span>
                      <span className="mt-1 block text-xs text-slate-600">
                        {trace.rootServiceName} · {formatTimestamp(trace.startTime)}
                      </span>
                      <span className="mt-1 block text-xs text-slate-500">
                        {formatDuration(trace.durationNanos)} · {trace.spanCount} spans
                        · {trace.errorCount} errors
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {!isLoading &&
        !isSearching &&
        !hasError &&
        traces.length === 0 &&
        hasSearched ? (
          <p className="mt-3 text-sm text-slate-600">
            No traces match this service and time range.
          </p>
        ) : null}
        {!isSearching &&
        errorsOnly &&
        traces.length > 0 &&
        visibleTraces.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">
            No traces with errors in these results. Turn off Errors only to see all
            results.
          </p>
        ) : null}
      </div>
    </div>
  );
}
