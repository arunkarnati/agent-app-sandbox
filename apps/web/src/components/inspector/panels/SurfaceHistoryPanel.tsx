"use client";

import { useMemo, useSyncExternalStore } from "react";
import { JsonPreview } from "@/components/shared/JsonPreview";
import type { InspectorPanelProps } from "@/components/inspector/types";
import {
  clearSurfaceActivityHistory,
  getSurfaceActivityHistorySnapshot,
  subscribeToSurfaceActivityHistory,
} from "@/lib/a2ui/surfaceActivityHistory";
import { getProbeDefinitionForAgentId } from "@/lib/probes/probeCatalog";

export function SurfaceHistoryPanel(_props: InspectorPanelProps) {
  const entries = useSyncExternalStore(
    subscribeToSurfaceActivityHistory,
    getSurfaceActivityHistorySnapshot,
    getSurfaceActivityHistorySnapshot,
  );
  const groups = useMemo(() => {
    const grouped = new Map<string, typeof entries>();
    for (const entry of entries) {
      const key = `${entry.agentId}\u0000${entry.threadId}\u0000${entry.surfaceId}`;
      grouped.set(key, [...(grouped.get(key) ?? []), entry]);
    }
    return [...grouped.values()].sort(
      (first, second) => second.at(-1)!.id - first.at(-1)!.id,
    );
  }, [entries]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs leading-5 text-slate-600">
          Shared across probe navigation while this app page is open; reloading clears
          the history.
        </p>
        <button
          type="button"
          disabled={entries.length === 0}
          onClick={clearSurfaceActivityHistory}
          className="shrink-0 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Clear history
        </button>
      </div>

      {groups.length > 0 ? (
        <div className="space-y-4">
          {groups.map((group) => {
            const first = group[0];
            const newestFirst = [...group].reverse();
            const probe = getProbeDefinitionForAgentId(first.agentId);
            return (
              <section
                key={`${first.agentId}-${first.threadId}-${first.surfaceId}`}
                className="rounded-lg border border-slate-200 bg-white p-3"
              >
                <header className="mb-3 border-b border-slate-100 pb-2">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Surface: {first.surfaceId}
                  </h4>
                  <p className="mt-1 break-all text-xs leading-5 text-slate-600">
                    Probe: {probe?.title ?? "Other agent"}
                    <br />
                    Thread: {first.threadId}
                  </p>
                </header>
                <ol className="space-y-2">
                  {newestFirst.map((entry) => (
                    <li key={entry.id}>
                      <details className="rounded-md border border-slate-200 bg-slate-50 p-2">
                        <summary className="cursor-pointer text-xs font-medium text-slate-800">
                          Entry {entry.id} · activity snapshot {entry.revision} ·{" "}
                          {entry.operations.length}{" "}
                          {entry.operations.length === 1 ? "operation" : "operations"} ·{" "}
                          {new Date(entry.capturedAt).toLocaleTimeString()}
                        </summary>
                        <p className="mt-2 break-all text-xs text-slate-600">
                          Activity ID: {entry.activityId}
                        </p>
                        <div className="mt-2">
                          <JsonPreview value={entry.operations} />
                        </div>
                      </details>
                    </li>
                  ))}
                </ol>
              </section>
            );
          })}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-600">
          No A2UI activities captured yet. Open a probe that streams A2UI and run a
          prompt to add its activity updates here.
        </p>
      )}
    </div>
  );
}
