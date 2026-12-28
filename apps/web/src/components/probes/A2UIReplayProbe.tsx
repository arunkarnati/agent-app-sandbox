"use client";

import { useAgent, useRenderTool } from "@copilotkit/react-core/v2";
import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import type { Message } from "@ag-ui/client";
import { z } from "zod";
import { GeneratedSurfacePreview } from "@/components/GeneratedSurfacePreview";
import { A2UIReplayCaptureControls } from "@/components/probes/A2UIReplayCaptureControls";
import { A2UIReplayPlaybackControls } from "@/components/probes/A2UIReplayPlaybackControls";
import { JsonPreview } from "@/components/shared/JsonPreview";
import { ProbeStagePanel } from "@/components/shared/ProbeStagePanel";
import type { ProbeStage } from "@/components/shared/ProbeStagePanel";
import { downloadBlob } from "@/lib/browser/downloadBlob";
import { getA2UIActivityUpdates } from "@/lib/a2ui/a2uiMessages";
import { builtInReplayRuns } from "@/lib/a2ui/replay/builtInReplayRuns";
import { createReplayRun, parseReplayRun } from "@/lib/a2ui/replay/replayRun";
import type { ReplayRun } from "@/lib/a2ui/replay/replayRun";
import {
  getReplayRunKey,
  useReplayRunController,
} from "@/lib/a2ui/replay/useReplayRunController";
import type { ReplayRunEntry } from "@/lib/a2ui/replay/useReplayRunController";

const REPLAY_STAGES = [
  {
    id: "thread",
    label: "Recorded thread",
    hint: "Messages visible through the selected event",
    owner: "Browser · selected fixture or saved run",
    description: "The selected recording’s message prefix, in original order.",
  },
  {
    id: "activities",
    label: "Activities and snapshots",
    hint: "Inspect operations and the surface after each update",
    owner: "Agent API · recorded a2ui-surface messages",
    description: "Activity payloads available through the selected event.",
  },
  {
    id: "express",
    label: "Express source",
    hint: "Model input and compiler result in the selected run",
    owner: "Model tool input + Agent API tool result · selected run",
    description: "Compare the source sent to the compiler with its recorded result.",
  },
  {
    id: "surface",
    label: "Surface preview",
    hint: "Surface rebuilt from the replay prefix",
    owner: "Browser · sandbox renderer; active chat unchanged",
    description: "A read-only surface reconstructed from the selected event prefix.",
  },
] as const;
type ReplayStageId = (typeof REPLAY_STAGES)[number]["id"];
const TYPED_REPLAY_STAGES: readonly ProbeStage<ReplayStageId>[] = REPLAY_STAGES;

function getMessageLabel(message: Message): string {
  switch (message.role) {
    case "assistant":
      return "Assistant";
    case "activity":
      return message.activityType === "a2ui-surface" ? "A2UI update" : "Activity";
    case "developer":
      return "Developer";
    case "reasoning":
      return "Reasoning";
    case "system":
      return "System";
    case "tool":
      return `Tool result · ${message.toolCallId}`;
    case "user":
      return "User";
  }
}

function getMessageText(message: Message): string | undefined {
  if (typeof message.content === "string") return message.content;
  if (!Array.isArray(message.content)) return undefined;

  return message.content
    .map((part) => ("text" in part && typeof part.text === "string" ? part.text : ""))
    .filter(Boolean)
    .join("\n");
}

function getActivitySummary(message: Message): string | undefined {
  if (
    message.role !== "activity" ||
    message.activityType !== "a2ui-surface" ||
    !Array.isArray(message.content.a2ui_operations)
  ) {
    return undefined;
  }

  return `${message.content.a2ui_operations.length} A2UI operations in this snapshot`;
}

function getExpressSources(messages: Message[]) {
  return messages.flatMap((message) => {
    const candidates: Array<{ id: string; kind: string; payload: unknown }> = [];

    if (message.role === "assistant") {
      for (const call of message.toolCalls ?? []) {
        try {
          candidates.push({
            id: call.id,
            kind: "Model tool input",
            payload: JSON.parse(call.function.arguments),
          });
        } catch {
          // Ignore tool arguments that are not JSON.
        }
      }
    }

    if (message.role === "tool" && typeof message.content === "string") {
      try {
        candidates.push({
          id: message.id,
          kind: "Agent API tool result",
          payload: JSON.parse(message.content),
        });
      } catch {
        // Ignore tool results that are not JSON.
      }
    }

    return candidates.flatMap(({ id, kind, payload }) => {
      if (
        typeof payload !== "object" ||
        payload === null ||
        !("express_source" in payload) ||
        typeof payload.express_source !== "string"
      ) {
        return [];
      }

      return [{ id, kind, source: payload.express_source }];
    });
  });
}

function getSafeFileName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "a2ui-replay-run";
}

function getReplayOptionLabel(entry: ReplayRunEntry): string {
  if (entry.source === "built-in") return entry.run.name;

  const capturedAt = entry.run.capturedAt.replace("T", " ").slice(0, 16);
  return `${entry.run.name} · saved ${capturedAt} UTC`;
}

function ReplayMessageCard({ message, index }: { message: Message; index: number }) {
  const messageText = message.role === "tool" ? undefined : getMessageText(message);
  const activitySummary = getActivitySummary(message);
  const toolCalls = message.role === "assistant" ? (message.toolCalls ?? []) : [];
  const toolResult = message.role === "tool";

  return (
    <li className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {index + 1}. {getMessageLabel(message)}
        </p>
        <code className="max-w-40 truncate text-[10px] text-slate-400">
          {message.id}
        </code>
      </div>
      {activitySummary ? (
        <p className="mt-2 text-sm text-slate-700">{activitySummary}</p>
      ) : null}
      {messageText ? (
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-800">
          {messageText}
        </p>
      ) : null}
      {toolCalls.length > 0 ? (
        <ul className="mt-2 space-y-2">
          {toolCalls.map((call) => (
            <li key={call.id} className="rounded-md bg-slate-50 p-2">
              <p className="font-mono text-xs font-medium text-slate-700">
                {call.function.name}
              </p>
              <pre className="mt-1 overflow-x-auto whitespace-pre-wrap text-xs text-slate-600">
                {call.function.arguments}
              </pre>
            </li>
          ))}
        </ul>
      ) : null}
      {toolResult && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-medium text-indigo-700">
            Show tool result payload
          </summary>
          <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-slate-950 p-3 text-xs leading-5 text-slate-100">
            {typeof message.content === "string"
              ? message.content
              : JSON.stringify(message.content, null, 2)}
          </pre>
        </details>
      )}
      {!messageText && !activitySummary && toolCalls.length === 0 && !toolResult ? (
        <p className="mt-2 text-sm text-slate-500">No displayable text.</p>
      ) : null}
    </li>
  );
}

export function A2UIReplayProbe() {
  const { agent } = useAgent();
  useRenderTool(
    {
      name: "render_express_surface",
      parameters: z.object({ express_source: z.string() }),
      render: ({ status }) => (
        <p className="my-2 text-xs text-slate-500">
          {status === "complete"
            ? "A2UI surface update captured in the replay below."
            : "Preparing A2UI surface update…"}
        </p>
      ),
    },
    [],
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replay = useReplayRunController({
    builtInRuns: builtInReplayRuns,
    initialKey: getReplayRunKey("built-in", builtInReplayRuns[0].id),
    initialPosition: "end",
  });
  const [runName, setRunName] = useState("My captured thread");
  const [selectedStage, setSelectedStage] = useState<ReplayStageId>("surface");
  const [importError, setImportError] = useState<string>();
  const [status, setStatus] = useState<string>();
  const {
    entries,
    selectedEntry,
    selectedRun,
    visibleMessages,
    currentIndex,
    isPlaying,
    isLoading: isLoadingLibrary,
    error: storageError,
    selectRun,
    replayFromStart,
    pause,
    moveToEvent,
    saveRun,
    deleteRun,
  } = replay;
  const activityUpdates = getA2UIActivityUpdates(visibleMessages);
  const expressSources = getExpressSources(visibleMessages);

  function handleRunSelection(key: string) {
    selectRun(key);
    setStatus(undefined);
  }

  async function saveCurrentThread() {
    if (agent.messages.length === 0) return;

    try {
      const run = createReplayRun(agent.messages, {
        name: runName.trim() || `Captured thread ${new Date().toLocaleString()}`,
      });
      await saveRun(run);
      setStatus(`Saved ${run.messages.length} messages to this browser.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save this thread.");
    }
  }

  function exportSelectedRun() {
    if (!selectedRun) return;

    downloadBlob(
      new Blob([JSON.stringify(selectedRun, null, 2)], {
        type: "application/json;charset=utf-8",
      }),
      `${getSafeFileName(selectedRun.name)}.json`,
    );
    setStatus(`Exported ${selectedRun.name}.`);
  }

  async function importRun(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    setImportError(undefined);
    try {
      const importedRun = parseReplayRun(JSON.parse(await file.text()));
      const run: ReplayRun = {
        ...importedRun,
        id: crypto.randomUUID(),
        name: importedRun.name,
      };
      await saveRun(run);
      setStatus(`Imported ${run.name} into this browser's replay library.`);
    } catch (error) {
      setImportError(
        error instanceof Error ? error.message : "Could not import this replay file.",
      );
    }
  }

  async function removeSelectedRun() {
    if (!selectedEntry || selectedEntry.source !== "saved") return;

    try {
      await deleteRun(selectedEntry.run.id);
      selectRun(getReplayRunKey("built-in", builtInReplayRuns[0].id), {
        autoplay: false,
        position: "end",
      });
      setStatus(`Removed ${selectedEntry.run.name} from this browser.`);
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : "Could not remove this replay run.",
      );
    }
  }

  return (
    <section
      aria-labelledby="a2ui-replay-title"
      className="flex h-full min-h-0 flex-col overflow-y-auto"
    >
      <header className="shrink-0 border-b border-slate-200 pb-4">
        <h1 id="a2ui-replay-title" className="text-2xl font-semibold">
          Replay chat threads and inspect A2UI updates
        </h1>
      </header>

      <A2UIReplayCaptureControls
        entries={entries}
        selectedKey={replay.selectedKey}
        onSelect={handleRunSelection}
        runName={runName}
        onRunNameChange={setRunName}
        canSave={agent.messages.length > 0}
        onSave={saveCurrentThread}
        isLoading={isLoadingLibrary}
        error={storageError}
        status={status}
        selectionLabel="Replay run"
        saveLabel="Save thread"
        optionLabel={getReplayOptionLabel}
        actions={
          <>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Import JSON
            </button>
            <input
              id="replay-import-file"
              name="replayImportFile"
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              aria-label="Import an A2UI replay JSON file"
              className="sr-only"
              onChange={importRun}
            />
            <button
              type="button"
              disabled={!selectedRun}
              onClick={exportSelectedRun}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Export JSON
            </button>
            <button
              type="button"
              disabled={selectedEntry?.source !== "saved"}
              onClick={removeSelectedRun}
              className="rounded-md border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Delete saved run
            </button>
          </>
        }
        footer={
          <>
            <p className="text-xs leading-5 text-slate-500">
              Saved runs stay in this browser for this site. They may contain full user
              and tool messages; use synthetic data. Exported JSON is a separate file
              you manage.
            </p>
            {importError ? (
              <p role="alert" className="mt-2 text-xs text-rose-700">
                {importError}
              </p>
            ) : null}
          </>
        }
      />

      {selectedRun ? (
        <section className="mt-4 flex shrink-0 flex-col">
          <header className="mb-3 shrink-0 rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-slate-900">Selected recording</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {selectedRun.messages.length} messages · captured{" "}
                  {new Date(selectedRun.capturedAt).toLocaleString()} ·{" "}
                  {selectedEntry?.source === "built-in"
                    ? "synthetic fixture"
                    : "local recording"}
                </p>
              </div>
            </div>
            <A2UIReplayPlaybackControls
              currentIndex={currentIndex}
              itemCount={selectedRun.messages.length}
              itemLabel="Event"
              sliderLabel="Replay event position"
              isPlaying={isPlaying}
              onReplayFromStart={replayFromStart}
              onPause={pause}
              onMoveToItem={moveToEvent}
              wrapperClassName="mt-3"
            />
          </header>

          <ProbeStagePanel
            idPrefix="a2ui-run-replay"
            label="Replay stages"
            stages={TYPED_REPLAY_STAGES}
            selectedStage={selectedStage}
            onStageChange={setSelectedStage}
            renderStage={(stage) => {
              switch (stage.id) {
                case "thread":
                  return (
                    <ol className="space-y-2">
                      {visibleMessages.map((message, index) => (
                        <ReplayMessageCard
                          key={`${message.id}-${index}`}
                          message={message}
                          index={index}
                        />
                      ))}
                    </ol>
                  );
                case "activities":
                  return activityUpdates.length > 0 ? (
                    <ol className="space-y-3">
                      {activityUpdates.map((update, index) => {
                        const messageIndex = visibleMessages.findIndex(
                          (message) => message.id === update.messageId,
                        );
                        if (messageIndex < 0) return null;

                        return (
                          <li
                            key={update.messageId}
                            className="rounded-lg border border-slate-200 p-3"
                          >
                            <h3 className="mb-3 text-xs font-semibold text-slate-700">
                              Activity {index + 1} · {update.messageId}
                            </h3>
                            <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(18rem,2fr)]">
                              <section
                                aria-label={`Surface after activity ${index + 1}`}
                              >
                                <h4 className="mb-2 text-xs font-semibold text-slate-700">
                                  Surface after this activity
                                </h4>
                                <GeneratedSurfacePreview
                                  messages={visibleMessages.slice(0, messageIndex + 1)}
                                />
                              </section>
                              <section
                                aria-label={`Operations for activity ${index + 1}`}
                              >
                                <h4 className="mb-2 text-xs font-semibold text-slate-700">
                                  Activity operations
                                </h4>
                                <JsonPreview value={update.operations} />
                              </section>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  ) : (
                    <p className="text-sm text-slate-500">
                      No A2UI activity appears before this event.
                    </p>
                  );
                case "express":
                  return expressSources.length > 0 ? (
                    <div className="space-y-3">
                      {expressSources.map((source, index) => (
                        <section
                          key={`${source.id}-${index}`}
                          className="rounded-lg border border-slate-200 p-3"
                        >
                          <h3 className="mb-2 text-xs font-semibold text-slate-700">
                            {source.kind} · {source.id}
                          </h3>
                          <pre className="max-h-[50vh] overflow-auto whitespace-pre-wrap break-words rounded-md bg-slate-950 p-3 text-xs leading-5 text-slate-100">
                            {source.source}
                          </pre>
                        </section>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      No Express source appears before this event.
                    </p>
                  );
                case "surface":
                  return <GeneratedSurfacePreview messages={visibleMessages} />;
              }
            }}
          />
        </section>
      ) : null}
      {!selectedRun && (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          No replay run is available. Import a replay JSON file or restore the built-in
          fixture.
        </p>
      )}
    </section>
  );
}

export function A2UIReplayGuidance() {
  return (
    <section aria-labelledby="a2ui-replay-guidance-title" className="space-y-4">
      <div>
        <h2 id="a2ui-replay-guidance-title" className="text-lg font-semibold">
          Read the replay stages
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Recorded thread shows messages through the selected event. Activities and
          snapshots pair each A2UI operation payload with the cumulative rendered
          surface after that activity. Express source compares model input with the
          compiler result; Surface preview rebuilds the selected message prefix.
        </p>
      </div>
      <div>
        <h3 className="text-sm font-semibold text-slate-800">Storage and playback</h3>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Capturing a thread requires the Agent API. Built-in and browser-saved runs
          replay locally without an agent call; saved runs remain in this browser and
          may contain user and tool messages, so use synthetic data.
        </p>
      </div>
    </section>
  );
}
