"use client";

import { useAgent } from "@copilotkit/react-core/v2";
import type { BaseEvent, Message } from "@ag-ui/client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { GeneratedSurfacePreview } from "@/components/GeneratedSurfacePreview";
import { EventTimeline } from "@/components/shared/EventTimeline";
import { JsonPreview } from "@/components/shared/JsonPreview";
import { ProbeTabs } from "@/components/shared/ProbeTabs";
import {
  A2UI_CUSTOM_CATALOG_PROBE_ID,
  customCatalogProbeCatalog,
} from "@/lib/a2ui/customCatalogProbeCatalog";

interface CapturedRun {
  id: string;
  number: number;
  messages: Message[];
  events: BaseEvent[];
}

export function A2UIChatProbe({ customCatalog = false }: { customCatalog?: boolean }) {
  const { agent } = useAgent();
  const [runs, setRuns] = useState<CapturedRun[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [selectedEventIndex, setSelectedEventIndex] = useState<number | null>(null);
  const activeRunId = useRef<string | null>(null);
  const runNumber = useRef(0);

  useEffect(() => {
    const subscription = agent.subscribe({
      onRunInitialized({ input }) {
        const number = runNumber.current + 1;
        runNumber.current = number;
        const id = `run-${number}`;
        activeRunId.current = id;
        setRuns((current) => [
          ...current.slice(-2),
          {
            id,
            number,
            messages: structuredClone(input.messages),
            events: [],
          },
        ]);
        setSelectedRunId(id);
        setSelectedEventIndex(null);
      },
      onEvent({ event }) {
        const id = activeRunId.current;
        if (!id) return;

        setRuns((current) =>
          current.map((run) =>
            run.id === id ? { ...run, events: [...run.events, event] } : run,
          ),
        );
      },
    });

    return () => subscription.unsubscribe();
  }, [agent]);

  const selectedRun = runs.find((run) => run.id === selectedRunId) ?? runs.at(-1);
  const selectedEvent =
    selectedRun && selectedEventIndex !== null
      ? selectedRun.events[selectedEventIndex]
      : selectedRun?.events.at(-1);

  return (
    <section
      aria-labelledby="a2ui-chat-title"
      className="flex h-full min-h-0 flex-col overflow-hidden"
    >
      <header className="shrink-0 border-b border-slate-200 pb-4">
        <h1 id="a2ui-chat-title" className="text-2xl font-semibold">
          Generate A2UI and inspect its live event trace
        </h1>
        <nav aria-label="A2UI catalog mode" className="mt-3 flex gap-2">
          <CatalogModeLink
            href="/probes/a2ui-chat-and-preview"
            selected={!customCatalog}
          >
            BasicCatalog
          </CatalogModeLink>
          <CatalogModeLink href="/probes/a2ui-custom-catalog" selected={customCatalog}>
            Synthetic Label catalog
          </CatalogModeLink>
        </nav>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {runs.length > 0 && (
          <section
            className="mt-4 flex min-h-0 flex-1 flex-col"
            aria-labelledby="live-run-title"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 id="live-run-title" className="text-sm font-semibold text-slate-900">
                Live backend run
              </h2>
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="Captured runs"
              >
                {runs.map((run) => (
                  <button
                    key={run.id}
                    type="button"
                    aria-pressed={selectedRun?.id === run.id}
                    onClick={() => {
                      setSelectedRunId(run.id);
                      setSelectedEventIndex(null);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      selectedRun?.id === run.id
                        ? "bg-indigo-700 text-white"
                        : "bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                    }`}
                  >
                    Run {run.number}
                    {run.number > 1 ? " · Follow-up" : ""}
                  </button>
                ))}
              </div>
            </div>

            {selectedRun && (
              <>
                <ProbeTabs
                  idPrefix="a2ui-chat-run"
                  label="A2UI run inspection"
                  defaultTabId="surface"
                  tabs={[
                    {
                      id: "surface",
                      label: "A2UI surface",
                      content: (
                        <GeneratedSurfacePreview
                          messages={agent.messages}
                          catalog={
                            customCatalog ? customCatalogProbeCatalog : undefined
                          }
                          catalogIdOverride={
                            customCatalog ? A2UI_CUSTOM_CATALOG_PROBE_ID : undefined
                          }
                        />
                      ),
                    },
                    {
                      id: "events",
                      label: "AG-UI events",
                      content: (
                        <div className="space-y-4">
                          <p role="status" className="text-xs text-slate-500">
                            {agent.isRunning
                              ? "Receiving AG-UI events from the backend…"
                              : `${selectedRun.events.length} AG-UI events captured.`}
                          </p>
                          <EventTimeline
                            events={selectedRun.events.map(({ type }) => type)}
                            selectedIndex={
                              selectedEvent
                                ? selectedRun.events.indexOf(selectedEvent)
                                : -1
                            }
                            onSelect={setSelectedEventIndex}
                            ariaLabel={`AG-UI events for run ${selectedRun.number}`}
                            emptyMessage="AG-UI events will appear here as the run streams."
                          />
                          <section aria-label="Selected AG-UI event payload">
                            <h3 className="mb-2 text-sm font-medium text-slate-700">
                              {selectedEvent
                                ? `Event · ${selectedEvent.type}`
                                : "Event payload"}
                            </h3>
                            {selectedEvent ? (
                              <JsonPreview value={selectedEvent} />
                            ) : (
                              <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
                                Select an event to inspect its payload.
                              </p>
                            )}
                          </section>
                        </div>
                      ),
                    },
                    {
                      id: "run-input",
                      label: "Run input",
                      content: (
                        <section
                          aria-label={`Run ${selectedRun.number} input messages`}
                        >
                          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                            <h3 className="text-sm font-medium text-slate-700">
                              Run input message snapshot
                            </h3>
                            <span className="text-xs text-slate-500">
                              {selectedRun.messages.length} messages
                            </span>
                          </div>
                          <p className="mb-2 text-xs text-slate-500">
                            Captured from this probe&apos;s chat when the run started.
                          </p>
                          <JsonPreview value={selectedRun.messages} />
                        </section>
                      ),
                    },
                  ]}
                />
              </>
            )}
          </section>
        )}
        {runs.length === 0 && (
          <div className="mt-4 flex min-h-0 flex-1 flex-col">
            <h2 className="mb-3 shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Dedicated surface preview
            </h2>
            <GeneratedSurfacePreview messages={agent.messages} />
          </div>
        )}

        {runs.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500" role="status">
            Run a prompt in this probe&apos;s chat to capture the backend stream.
          </p>
        ) : null}
      </div>
    </section>
  );
}

function CatalogModeLink({
  children,
  href,
  selected,
}: {
  children: string;
  href: string;
  selected: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={selected ? "page" : undefined}
      className={`rounded-md border px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
        selected
          ? "border-indigo-700 bg-indigo-50 text-indigo-900"
          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
      }`}
    >
      {children}
    </Link>
  );
}

export function A2UIChatGuidance() {
  return (
    <section aria-labelledby="a2ui-chat-guidance-title" className="space-y-4">
      <div>
        <h2 id="a2ui-chat-guidance-title" className="text-lg font-semibold">
          Choose a catalog mode
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          BasicCatalog exercises the shared A2UI component catalog. Synthetic Label
          catalog uses a small custom catalog and matching renderer. The modes keep
          separate agent threads; switching modes does not copy chat history.
        </p>
      </div>
      <div>
        <h3 className="text-sm font-semibold text-slate-800">Inspect a run</h3>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          The surface tab shows rendered output. AG-UI events and Run input show the
          client-observed event stream and the messages sent at the start of each run.
        </p>
      </div>
    </section>
  );
}
