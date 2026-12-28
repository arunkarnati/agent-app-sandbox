type DashboardRefreshControlsProps = {
  refreshing: boolean;
  autoRefreshEnabled: boolean;
  onRefresh: () => void;
  onAutoRefreshChange: (enabled: boolean) => void;
};

export default function DashboardRefreshControls({
  refreshing,
  autoRefreshEnabled,
  onRefresh,
  onAutoRefreshChange,
}: DashboardRefreshControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
      <button
        type="button"
        disabled={refreshing}
        onClick={onRefresh}
        className="flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-slate-700 disabled:cursor-wait disabled:opacity-60"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className={`size-4 ${refreshing ? "animate-spin" : ""}`}
        >
          <path
            d="M16.5 10a6.5 6.5 0 1 1-1.9-4.6M16.5 3.5v3.8h-3.8"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {refreshing ? "Refreshing…" : "Refresh now"}
      </button>

      <span aria-hidden="true" className="h-7 w-px bg-slate-200" />

      <label className="flex cursor-pointer items-center gap-2 px-1 text-sm font-medium text-slate-700">
        <input
          type="checkbox"
          role="switch"
          checked={autoRefreshEnabled}
          onChange={(event) => onAutoRefreshChange(event.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="relative h-6 w-11 rounded-full bg-slate-300 transition-colors before:absolute before:left-1 before:top-1 before:size-4 before:rounded-full before:bg-white before:shadow-sm before:transition-transform peer-checked:bg-indigo-700 peer-checked:before:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-700"
        />
        Auto-refresh
      </label>

      <span
        aria-live="polite"
        className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
          autoRefreshEnabled
            ? "bg-emerald-50 text-emerald-800"
            : "bg-slate-100 text-slate-600"
        }`}
      >
        <span
          aria-hidden="true"
          className={`size-1.5 rounded-full ${
            autoRefreshEnabled ? "bg-emerald-600" : "bg-slate-400"
          }`}
        />
        {autoRefreshEnabled ? "On · every 5 sec" : "Off"}
      </span>
    </div>
  );
}
