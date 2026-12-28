"use client";

import { useState } from "react";
import { PROTOCOL_EXPLORER_SNAPSHOTS } from "@/lib/protocolExplorer/protocolExplorerCatalog";

const DEFAULT_SNAPSHOT_ID = "ag-ui";

export function ProtocolSnapshotViewer() {
  const [selectedSnapshotId, setSelectedSnapshotId] = useState(DEFAULT_SNAPSHOT_ID);
  const selectedSnapshot =
    PROTOCOL_EXPLORER_SNAPSHOTS.find(({ id }) => id === selectedSnapshotId) ??
    PROTOCOL_EXPLORER_SNAPSHOTS[0];

  return (
    <section
      aria-labelledby="protocol-snapshots-heading"
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
            Read-only examples
          </p>
          <h2
            id="protocol-snapshots-heading"
            className="mt-1 text-lg font-semibold text-slate-950"
          >
            Sample protocol snapshots
          </h2>
          <p className="mt-1 text-sm leading-5 text-slate-600">
            Choose a sample to view its exact JSON or text shape. These examples do not
            make a network request.
          </p>
        </div>
        <a
          href={selectedSnapshot.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium text-indigo-700 underline decoration-indigo-300 underline-offset-4 hover:text-indigo-900"
        >
          Open {selectedSnapshot.protocolName} specification
        </a>
      </div>

      <div
        aria-label="Sample protocol snapshots"
        className="mt-4 flex flex-wrap gap-2"
        role="group"
      >
        {PROTOCOL_EXPLORER_SNAPSHOTS.map((snapshot) => (
          <button
            key={snapshot.id}
            type="button"
            aria-pressed={selectedSnapshot.id === snapshot.id}
            onClick={() => setSelectedSnapshotId(snapshot.id)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
              selectedSnapshot.id === snapshot.id
                ? "bg-indigo-700 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {snapshot.protocolName}
          </button>
        ))}
      </div>

      <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            {selectedSnapshot.title}
          </h3>
          <span className="text-xs text-slate-500">
            {selectedSnapshot.protocolName} {selectedSnapshot.version} ·{" "}
            {selectedSnapshot.format}
          </span>
        </div>
        <p className="mt-1 text-sm leading-5 text-slate-600">
          {selectedSnapshot.description}
        </p>
        <pre
          aria-label={`${selectedSnapshot.protocolName} sample snapshot`}
          className="mt-3 max-h-[28rem] overflow-auto rounded-lg bg-slate-950 p-4 text-xs leading-5 text-slate-100"
        >
          {selectedSnapshot.example}
        </pre>
      </div>
    </section>
  );
}
