"use client";

import { useMemo, useState } from "react";
import {
  PROTOCOL_EXPLORER_ENTRIES,
  PROTOCOL_EXPLORER_PROTOCOLS,
  type ProtocolExplorerEntry,
} from "@/lib/protocolExplorer/protocolExplorerCatalog";
import { AgUiStreamDemo } from "./AgUiStreamDemo";
import { ProtocolSnapshotViewer } from "./ProtocolSnapshotViewer";
import { SseStreamDemo } from "./SseStreamDemo";

const DEFAULT_ENTRY_ID = "ag-ui:RunStartedEvent";

export function ProtocolExplorer() {
  const [query, setQuery] = useState("");
  const [protocolFilter, setProtocolFilter] = useState("all");
  const [selectedEntryId, setSelectedEntryId] = useState(DEFAULT_ENTRY_ID);
  const normalizedQuery = query.trim().toLocaleLowerCase();

  const filteredEntries = useMemo(
    () =>
      PROTOCOL_EXPLORER_ENTRIES.filter((entry) => {
        const matchesProtocol =
          protocolFilter === "all" || entry.protocolId === protocolFilter;
        const searchableText = [
          entry.protocolName,
          entry.version,
          entry.title,
          entry.kind,
          entry.description,
          ...entry.fields.flatMap((field) => [
            field.name,
            field.type,
            field.description,
          ]),
        ]
          .join(" ")
          .toLocaleLowerCase();

        return matchesProtocol && searchableText.includes(normalizedQuery);
      }),
    [normalizedQuery, protocolFilter],
  );

  const selectedEntry =
    filteredEntries.find(({ id }) => id === selectedEntryId) ?? filteredEntries[0];
  const selectedProtocol = PROTOCOL_EXPLORER_PROTOCOLS.find(
    ({ id }) => id === selectedEntry?.protocolId,
  );

  return (
    <div className="space-y-5">
      <ProtocolSnapshotViewer />
      <section aria-label="Protocol roles" className="grid gap-3 md:grid-cols-3">
        {PROTOCOL_EXPLORER_PROTOCOLS.map((protocol) => (
          <button
            key={protocol.id}
            type="button"
            aria-pressed={protocolFilter === protocol.id}
            onClick={() => setProtocolFilter(protocol.id)}
            className={`rounded-xl border p-4 text-left transition ${
              protocolFilter === protocol.id
                ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-100"
                : "border-slate-200 bg-white hover:border-indigo-300"
            }`}
          >
            <span className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
              {protocol.layer}
            </span>
            <span className="mt-2 block text-lg font-semibold text-slate-950">
              {protocol.name}{" "}
              <span className="text-sm font-medium">{protocol.version}</span>
            </span>
            <span className="mt-1 block text-sm leading-5 text-slate-600">
              {protocol.summary}
            </span>
          </button>
        ))}
      </section>

      <p className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm leading-6 text-sky-950">
        These protocols describe different parts of a flow: AG-UI defines agent
        interaction, A2UI defines UI payloads, and SSE defines text-stream framing. A2UI
        or AG-UI data can be carried inside a transport such as SSE.
      </p>

      <section className="grid gap-5 lg:grid-cols-[minmax(17rem,0.8fr)_minmax(0,1.7fr)]">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-4">
            <label className="grid gap-1.5 text-sm font-medium text-slate-800">
              Search protocols, schemas, and fields
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Try messageId, delta, or data"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal text-slate-950 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              />
            </label>
            <div
              role="group"
              aria-label="Filter by protocol"
              className="mt-3 flex flex-wrap gap-2"
            >
              <ProtocolFilterButton
                active={protocolFilter === "all"}
                onClick={() => setProtocolFilter("all")}
              >
                All
              </ProtocolFilterButton>
              {PROTOCOL_EXPLORER_PROTOCOLS.map((protocol) => (
                <ProtocolFilterButton
                  key={protocol.id}
                  active={protocolFilter === protocol.id}
                  onClick={() => setProtocolFilter(protocol.id)}
                >
                  {protocol.name}
                </ProtocolFilterButton>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-500" role="status">
              {filteredEntries.length} schema entries
            </p>
          </div>

          <div className="max-h-[38rem] overflow-auto p-2">
            {filteredEntries.length > 0 && (
              <ul className="space-y-1">
                {filteredEntries.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      aria-pressed={selectedEntry?.id === entry.id}
                      onClick={() => setSelectedEntryId(entry.id)}
                      className={`w-full rounded-lg px-3 py-2.5 text-left ${
                        selectedEntry?.id === entry.id
                          ? "bg-indigo-50 text-indigo-950"
                          : "text-slate-800 hover:bg-slate-50"
                      }`}
                    >
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-sm font-semibold">
                          {entry.title}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[0.7rem] font-medium text-slate-600">
                          {entry.protocolName} · {entry.kind}
                        </span>
                      </span>
                      <span className="mt-1 block line-clamp-2 text-xs leading-5 text-slate-600">
                        {entry.description}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {filteredEntries.length === 0 && (
              <p className="p-4 text-sm text-slate-600">
                No protocol entries match that search.
              </p>
            )}
          </div>
        </div>

        {selectedEntry && selectedProtocol ? (
          <ProtocolEntryDetails entry={selectedEntry} protocol={selectedProtocol} />
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            Choose an entry or adjust the search to see its fields and example.
          </div>
        )}
      </section>
    </div>
  );
}

function ProtocolFilterButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-xs font-semibold ${
        active
          ? "bg-indigo-700 text-white"
          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
      }`}
    >
      {children}
    </button>
  );
}

function ProtocolEntryDetails({
  entry,
  protocol,
}: {
  entry: ProtocolExplorerEntry;
  protocol: (typeof PROTOCOL_EXPLORER_PROTOCOLS)[number];
}) {
  return (
    <article className="min-w-0 space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
              {entry.protocolName} {entry.version} · {entry.kind}
            </p>
            <h3 className="mt-2 break-words font-mono text-xl font-semibold text-slate-950">
              {entry.title}
            </h3>
          </div>
          <a
            href={entry.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-medium text-indigo-700 underline decoration-indigo-300 underline-offset-4 hover:text-indigo-900"
          >
            Schema source
          </a>
        </div>
        <p className="mt-3 text-sm leading-6 text-slate-700">{entry.description}</p>

        <h4 className="mt-5 text-sm font-semibold text-slate-900">Fields</h4>
        {entry.fields.length > 0 && (
          <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[38rem] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-3 py-2">
                    Name
                  </th>
                  <th scope="col" className="px-3 py-2">
                    Type
                  </th>
                  <th scope="col" className="px-3 py-2">
                    Presence
                  </th>
                  <th scope="col" className="px-3 py-2">
                    Meaning
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entry.fields.map((field) => (
                  <tr key={field.name} className="align-top">
                    <th
                      scope="row"
                      className="px-3 py-2 font-mono font-medium text-slate-900"
                    >
                      {field.name}
                    </th>
                    <td className="px-3 py-2 font-mono text-xs text-slate-700">
                      {field.type}
                    </td>
                    <td className="px-3 py-2 text-slate-600">
                      {field.required ? "Required" : "Optional"}
                    </td>
                    <td className="px-3 py-2 leading-5 text-slate-600">
                      {field.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {entry.fields.length === 0 && (
          <p className="mt-2 text-sm text-slate-600">
            This schema entry composes other definitions. Follow the references in the
            raw schema below.
          </p>
        )}

        {entry.schema ? (
          <details className="mt-4 border-t border-slate-100 pt-3">
            <summary className="cursor-pointer text-sm font-medium text-indigo-700 hover:text-indigo-900">
              View raw JSON Schema
            </summary>
            <pre className="mt-3 max-h-[28rem] overflow-auto rounded-lg bg-slate-950 p-3 text-xs leading-5 text-slate-100">
              {JSON.stringify(entry.schema, null, 2)}
            </pre>
          </details>
        ) : null}
      </section>

      {protocol.id === "sse" ? <SseStreamDemo /> : null}
      {protocol.id === "ag-ui" ? <AgUiStreamDemo /> : null}
    </article>
  );
}
