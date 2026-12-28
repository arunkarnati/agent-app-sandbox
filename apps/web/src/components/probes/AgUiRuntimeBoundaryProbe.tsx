"use client";

import { useAgent } from "@copilotkit/react-core/v2";
import type { BaseEvent, Message } from "@ag-ui/client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";
import { EventTimeline } from "@/components/shared/EventTimeline";
import { JsonPreview } from "@/components/shared/JsonPreview";
import { ProbeTabs } from "@/components/shared/ProbeTabs";
import { readBrowserStorageItem, writeBrowserStorageItem } from "@/lib/browser/storage";
import type { RuntimeBoundaryCapture } from "@/lib/probes/runtimeBoundaryCapture";

interface CapturedRun {
  runId: string;
  inputMessages: Message[];
  upstreamEvents: BaseEvent[];
  clientEvents: BaseEvent[];
  upstreamComplete: boolean;
  clientComplete: boolean;
  upstreamError?: string;
  clientError?: string;
}

interface SavedBoundaryState {
  runs: CapturedRun[];
  selectedRunId: string | null;
}

function subscribeToHydration() {
  return () => {};
}

function getClientHydrationSnapshot() {
  return true;
}

function getServerHydrationSnapshot() {
  return false;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isCapturedRun(value: unknown): value is CapturedRun {
  if (!isRecord(value)) return false;

  return (
    typeof value.runId === "string" &&
    Array.isArray(value.inputMessages) &&
    value.inputMessages.every(
      (message) =>
        isRecord(message) &&
        typeof message.id === "string" &&
        typeof message.role === "string",
    ) &&
    Array.isArray(value.upstreamEvents) &&
    value.upstreamEvents.every(
      (event) => isRecord(event) && typeof event.type === "string",
    ) &&
    Array.isArray(value.clientEvents) &&
    value.clientEvents.every(
      (event) => isRecord(event) && typeof event.type === "string",
    ) &&
    typeof value.upstreamComplete === "boolean" &&
    typeof value.clientComplete === "boolean"
  );
}

function readSavedBoundaryState(): SavedBoundaryState {
  try {
    const stored = JSON.parse(
      readBrowserStorageItem("agUiRuntimeBoundaryCapture") ?? "null",
    ) as unknown;
    if (!isRecord(stored) || !Array.isArray(stored.runs)) {
      return { runs: [], selectedRunId: null };
    }

    const runs = stored.runs.filter(isCapturedRun).slice(-3);
    const selectedRunId =
      typeof stored.selectedRunId === "string" &&
      runs.some((run) => run.runId === stored.selectedRunId)
        ? stored.selectedRunId
        : (runs.at(-1)?.runId ?? null);

    return { runs, selectedRunId };
  } catch {
    return { runs: [], selectedRunId: null };
  }
}

function getRunNumber(run: CapturedRun) {
  return run.inputMessages.filter((message) => message.role === "user").length;
}

function updateRun(
  runs: CapturedRun[],
  runId: string,
  update: (run: CapturedRun) => CapturedRun,
) {
  return runs.map((run) => (run.runId === runId ? update(run) : run));
}

export function AgUiRuntimeBoundaryProbe() {
  const isHydrated = useSyncExternalStore(
    subscribeToHydration,
    getClientHydrationSnapshot,
    getServerHydrationSnapshot,
  );

  if (!isHydrated) {
    return (
      <p role="status" className="p-4 text-sm text-slate-500">
        Restoring captured runs…
      </p>
    );
  }

  return <AgUiRuntimeBoundaryContent />;
}

function AgUiRuntimeBoundaryContent() {
  const { agent } = useAgent();
  const [savedState] = useState(readSavedBoundaryState);
  const [runs, setRuns] = useState(savedState.runs);
  const [selectedRunId, setSelectedRunId] = useState(savedState.selectedRunId);
  const [selectedUpstreamIndex, setSelectedUpstreamIndex] = useState<number | null>(
    null,
  );
  const [selectedClientIndex, setSelectedClientIndex] = useState<number | null>(null);

  useEffect(() => {
    writeBrowserStorageItem(
      "agUiRuntimeBoundaryCapture",
      JSON.stringify({ runs, selectedRunId }),
    );
  }, [runs, selectedRunId]);

  useEffect(() => {
    const subscription = agent.subscribe({
      onRunInitialized({ input }) {
        if (input.messages.length === 0) return;

        const runId = input.runId;
        setRuns((current) => [
          ...current.slice(-2),
          {
            runId,
            inputMessages: structuredClone(input.messages),
            upstreamEvents: [],
            clientEvents: [],
            upstreamComplete: false,
            clientComplete: false,
          },
        ]);
        setSelectedRunId(runId);
        setSelectedUpstreamIndex(null);
        setSelectedClientIndex(null);
      },
      onEvent({ event, input }) {
        setRuns((current) =>
          updateRun(current, input.runId, (run) => ({
            ...run,
            clientEvents: [...run.clientEvents, event],
          })),
        );
      },
      onRunFailed({ error, input }) {
        setRuns((current) =>
          updateRun(current, input.runId, (run) => ({
            ...run,
            clientError: error.message,
            clientComplete: true,
          })),
        );
      },
      onRunFinalized({ input }) {
        setRuns((current) =>
          updateRun(current, input.runId, (run) => ({ ...run, clientComplete: true })),
        );
      },
    });

    return () => subscription.unsubscribe();
  }, [agent]);

  const selectedRun = runs.find((run) => run.runId === selectedRunId) ?? runs.at(-1);
  const selectedRunIdForCapture = selectedRun?.runId;
  const selectedRunClientComplete = selectedRun?.clientComplete ?? false;

  useEffect(() => {
    if (!selectedRunIdForCapture) return;

    let cancelled = false;
    let intervalId: number | undefined;
    const pollCapture = async () => {
      try {
        const capture = await fetchJsonResponse<RuntimeBoundaryCapture | null>(
          `/api/probes/runtime-boundary?runId=${encodeURIComponent(selectedRunIdForCapture)}`,
          { cache: "no-store" },
          "Could not read the upstream capture.",
        );
        if (cancelled) return;
        if (!capture) {
          if (selectedRunClientComplete) {
            setRuns((current) =>
              updateRun(current, selectedRunIdForCapture, (run) => ({
                ...run,
                upstreamComplete: true,
                upstreamError: "No upstream capture was recorded for this run.",
              })),
            );
            if (intervalId !== undefined) window.clearInterval(intervalId);
          }
          return;
        }

        setRuns((current) =>
          updateRun(current, selectedRunIdForCapture, (run) => ({
            ...run,
            upstreamEvents: capture.events,
            upstreamComplete: capture.complete,
            upstreamError: capture.error,
          })),
        );
        if (capture.complete && intervalId !== undefined) {
          window.clearInterval(intervalId);
        }
      } catch (error) {
        if (selectedRunClientComplete) {
          setRuns((current) =>
            updateRun(current, selectedRunIdForCapture, (run) => ({
              ...run,
              upstreamComplete: true,
              upstreamError:
                error instanceof Error
                  ? error.message
                  : "Could not read the upstream capture.",
            })),
          );
          if (intervalId !== undefined) window.clearInterval(intervalId);
        }
      }
    };

    void pollCapture();
    intervalId = window.setInterval(pollCapture, 400);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [selectedRunClientComplete, selectedRunIdForCapture]);

  const selectedUpstreamEvent =
    selectedRun && selectedUpstreamIndex !== null
      ? selectedRun.upstreamEvents[selectedUpstreamIndex]
      : selectedRun?.upstreamEvents.at(-1);
  const selectedClientEvent =
    selectedRun && selectedClientIndex !== null
      ? selectedRun.clientEvents[selectedClientIndex]
      : selectedRun?.clientEvents.at(-1);

  return (
    <section
      aria-labelledby="runtime-boundary-title"
      className="flex h-full min-h-0 flex-col overflow-hidden"
    >
      <header className="shrink-0 border-b border-slate-200 pb-4">
        <h1 id="runtime-boundary-title" className="text-2xl font-semibold">
          Trace AG-UI events across CopilotKit Runtime
        </h1>
      </header>

      {runs.length === 0 ? (
        <p role="status" className="mt-4 text-sm text-slate-500">
          Send a prompt in this probe&apos;s chat sidebar to capture a run. For A2UI
          events, ask the agent to create or update a visual summary using A2UI Express.
        </p>
      ) : null}

      {runs.length > 0 && (
        <div className="mt-4 flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">Captured runs</h2>
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Captured runs"
            >
              {runs.map((run) => (
                <button
                  key={run.runId}
                  type="button"
                  aria-pressed={selectedRun?.runId === run.runId}
                  onClick={() => {
                    setSelectedRunId(run.runId);
                    setSelectedUpstreamIndex(null);
                    setSelectedClientIndex(null);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    selectedRun?.runId === run.runId
                      ? "bg-indigo-700 text-white"
                      : "bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                  }`}
                >
                  Run {getRunNumber(run)}
                  {getRunNumber(run) > 1 ? " · Follow-up" : ""}
                </button>
              ))}
            </div>
          </div>

          {selectedRun && (
            <ProbeTabs
              idPrefix="runtime-boundary"
              label="Runtime boundary data"
              defaultTabId="upstream"
              tabs={[
                {
                  id: "upstream",
                  label: "Agent API events",
                  content: (
                    <BoundaryEventColumn
                      title="Agent API → CopilotKit Runtime"
                      description={
                        selectedRun.upstreamComplete
                          ? `${selectedRun.upstreamEvents.length} upstream events captured.`
                          : "Capturing the upstream stream as it arrives…"
                      }
                      error={selectedRun.upstreamError}
                      events={selectedRun.upstreamEvents}
                      selectedIndex={selectedUpstreamIndex}
                      onSelect={setSelectedUpstreamIndex}
                      selectedEvent={selectedUpstreamEvent}
                    />
                  ),
                },
                {
                  id: "client",
                  label: "Browser events",
                  content: (
                    <BoundaryEventColumn
                      title="CopilotKit Runtime → Browser"
                      description={
                        selectedRun.clientComplete
                          ? `${selectedRun.clientEvents.length} client events observed.`
                          : "Waiting for client-observed events…"
                      }
                      error={selectedRun.clientError}
                      events={selectedRun.clientEvents}
                      selectedIndex={selectedClientIndex}
                      onSelect={setSelectedClientIndex}
                      selectedEvent={selectedClientEvent}
                    />
                  ),
                },
                {
                  id: "run-input",
                  label: "Run input",
                  content: (
                    <section
                      aria-label={`Run ${getRunNumber(selectedRun)} input messages`}
                    >
                      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-sm font-medium text-slate-700">
                          Run input message snapshot
                        </h3>
                        <span className="text-xs text-slate-500">
                          {selectedRun.inputMessages.length} messages
                        </span>
                      </div>
                      <JsonPreview value={selectedRun.inputMessages} />
                    </section>
                  ),
                },
              ]}
            />
          )}
        </div>
      )}
    </section>
  );
}

function BoundaryEventColumn({
  title,
  description,
  error,
  events,
  selectedIndex,
  onSelect,
  selectedEvent,
}: {
  title: string;
  description: string;
  error?: string;
  events: BaseEvent[];
  selectedIndex: number | null;
  onSelect: (index: number) => void;
  selectedEvent?: BaseEvent;
}) {
  const activeIndex = selectedIndex ?? events.length - 1;

  return (
    <section className="min-w-0" aria-label={title}>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mb-3 mt-1 text-xs text-slate-500" role="status">
        {error ? `${description} ${error}` : description}
      </p>
      <EventTimeline
        events={events.map(({ type }) => type)}
        selectedIndex={activeIndex}
        onSelect={onSelect}
        ariaLabel={`${title} events`}
        emptyMessage="Events will appear as the run streams."
      />
      <div className="mt-3">
        <h4 className="mb-2 text-xs font-medium text-slate-700">
          {selectedEvent
            ? `Selected payload · ${selectedEvent.type}`
            : "Selected payload"}
        </h4>
        {selectedEvent ? (
          <JsonPreview value={selectedEvent} />
        ) : (
          <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
            No event payload has arrived yet.
          </p>
        )}
      </div>
    </section>
  );
}
