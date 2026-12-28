import { useState } from "react";
import { DeveloperToolHeading } from "./DeveloperToolHeading";
import { DEFAULT_SNAPSHOT_JSON } from "@/lib/a2ui/snapshotDefaults";

type SnapshotChange = {
  path: string;
  kind: "Added" | "Removed" | "Changed";
  before?: unknown;
  after?: unknown;
};

function compareValues(
  before: unknown,
  after: unknown,
  path = "snapshot",
): SnapshotChange[] {
  if (Object.is(before, after)) {
    return [];
  }
  if (Array.isArray(before) && Array.isArray(after)) {
    const changes: SnapshotChange[] = [];
    const length = Math.max(before.length, after.length);
    for (let index = 0; index < length; index += 1) {
      if (index >= before.length) {
        changes.push({ path: `${path}[${index}]`, kind: "Added", after: after[index] });
      } else if (index >= after.length) {
        changes.push({
          path: `${path}[${index}]`,
          kind: "Removed",
          before: before[index],
        });
      } else {
        changes.push(
          ...compareValues(before[index], after[index], `${path}[${index}]`),
        );
      }
    }
    return changes;
  }
  if (isRecord(before) && isRecord(after)) {
    const changes: SnapshotChange[] = [];
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    for (const key of [...keys].sort()) {
      const childPath = `${path}.${key}`;
      if (!Object.hasOwn(before, key)) {
        changes.push({ path: childPath, kind: "Added", after: after[key] });
      } else if (!Object.hasOwn(after, key)) {
        changes.push({ path: childPath, kind: "Removed", before: before[key] });
      } else {
        changes.push(...compareValues(before[key], after[key], childPath));
      }
    }
    return changes;
  }
  return [{ path, kind: "Changed", before, after }];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSnapshot(value: string): unknown {
  return JSON.parse(value);
}

function displayValue(value: unknown): string {
  const formatted = JSON.stringify(value);
  return formatted === undefined ? "(missing)" : formatted;
}

export function CompareSnapshotsTool({ latestSnapshot }: { latestSnapshot: string }) {
  const [beforeJson, setBeforeJson] = useState(DEFAULT_SNAPSHOT_JSON);
  const [afterJson, setAfterJson] = useState(DEFAULT_SNAPSHOT_JSON);
  const [changes, setChanges] = useState<SnapshotChange[]>();
  const [error, setError] = useState<string>();

  function compareSnapshots() {
    setError(undefined);
    try {
      setChanges(compareValues(parseSnapshot(beforeJson), parseSnapshot(afterJson)));
    } catch {
      setError("Both snapshots must contain valid JSON.");
      setChanges(undefined);
    }
  }

  return (
    <div className="space-y-4">
      <DeveloperToolHeading
        title="Compare snapshots"
        description="Compare two A2UI message arrays and review added, removed, and changed values by path."
      />
      <div className="grid gap-3 lg:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          Earlier snapshot
          <textarea
            value={beforeJson}
            onChange={(event) => setBeforeJson(event.target.value)}
            spellCheck={false}
            className="mt-1 min-h-48 w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Later snapshot
          <textarea
            value={afterJson}
            onChange={(event) => setAfterJson(event.target.value)}
            spellCheck={false}
            className="mt-1 min-h-48 w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setAfterJson(latestSnapshot)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Load latest compile as later snapshot
        </button>
        <button
          type="button"
          onClick={compareSnapshots}
          className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800"
        >
          Compare snapshots
        </button>
        {error ? (
          <p role="alert" className="text-sm text-rose-700">
            {error}
          </p>
        ) : null}
      </div>
      {changes && (
        <section
          aria-label="Snapshot comparison results"
          className="rounded-lg border border-slate-200"
        >
          <h4 className="border-b border-slate-200 px-3 py-2 text-sm font-semibold text-slate-900">
            {changes.length === 0
              ? "Snapshots are identical"
              : `${changes.length} changes`}
          </h4>
          {changes.length > 0 && (
            <ul className="divide-y divide-slate-200">
              {changes.map((change, index) => (
                <li key={`${change.path}:${index}`} className="space-y-1 p-3 text-xs">
                  <p className="font-medium text-slate-800">
                    {change.kind} <code>{change.path}</code>
                  </p>
                  {change.kind !== "Added" ? (
                    <p className="text-rose-800">
                      Before: {displayValue(change.before)}
                    </p>
                  ) : null}
                  {change.kind !== "Removed" ? (
                    <p className="text-emerald-800">
                      After: {displayValue(change.after)}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
