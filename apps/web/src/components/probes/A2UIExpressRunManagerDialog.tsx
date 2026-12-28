"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { A2UIReplayPlaybackControls } from "@/components/probes/A2UIReplayPlaybackControls";
import type { ReplayRun } from "@/lib/a2ui/replay/replayRun";
import { parseReplayRun } from "@/lib/a2ui/replay/replayRun";
import { downloadBlob } from "@/lib/browser/downloadBlob";

type RunWorkspaceMode = "replay" | "manage";

type A2UIExpressRunManagerDialogProps = {
  canSaveCurrentRun: boolean;
  currentRunName: string;
  currentEventIndex: number;
  isLoading: boolean;
  isPlaying: boolean;
  onClose: () => void;
  onDeleteRun: (run: ReplayRun) => Promise<void>;
  onImportRun: (run: ReplayRun) => Promise<void>;
  onMoveToEvent: (index: number) => void;
  onPauseReplay: () => void;
  onReplayFromStart: () => void;
  onSaveCurrentRun: (name: string) => Promise<void>;
  onSelectRun: (key: string) => void;
  preview: ReactNode;
  savedRuns: ReplayRun[];
  selectedRun?: ReplayRun;
  selectedRunKey: string;
  storageError?: string;
};

function getSafeFileName(name: string): string {
  return name.replaceAll(/[^a-z0-9-_]+/gi, "-").replaceAll(/^-|-$/g, "") || "a2ui-run";
}

export function A2UIExpressRunManagerDialog({
  canSaveCurrentRun,
  currentRunName,
  currentEventIndex,
  isLoading,
  isPlaying,
  onClose,
  onDeleteRun,
  onImportRun,
  onMoveToEvent,
  onPauseReplay,
  onReplayFromStart,
  onSaveCurrentRun,
  onSelectRun,
  preview,
  savedRuns,
  selectedRun,
  selectedRunKey,
  storageError,
}: A2UIExpressRunManagerDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<RunWorkspaceMode>(selectedRun ? "replay" : "manage");
  const [runName, setRunName] = useState(currentRunName);
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState<string>();
  const [error, setError] = useState<string>();
  const eventCount = selectedRun?.messages.length ?? 0;
  const eventNumber = selectedRun ? Math.min(currentEventIndex + 1, eventCount) : 0;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  async function saveCurrentRun() {
    const name = runName.trim();
    if (!canSaveCurrentRun || isSaving || !name) return;

    setIsSaving(true);
    setError(undefined);
    setStatus(undefined);
    try {
      await onSaveCurrentRun(name);
      setStatus(`Saved “${name}” in this browser.`);
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Could not save this run.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function importRun(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    setError(undefined);
    setStatus(undefined);
    try {
      const run = parseReplayRun(JSON.parse(await file.text()));
      await onImportRun(run);
      setStatus(`Imported “${run.name}” into this browser.`);
    } catch (importError) {
      setError(
        importError instanceof Error
          ? importError.message
          : "Could not import this run.",
      );
    }
  }

  async function deleteRun(run: ReplayRun) {
    setError(undefined);
    setStatus(undefined);
    try {
      await onDeleteRun(run);
      setStatus(`Deleted “${run.name}”.`);
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Could not delete this run.",
      );
    }
  }

  function exportRun(run: ReplayRun) {
    downloadBlob(
      new Blob([JSON.stringify(run, null, 2)], {
        type: "application/json;charset=utf-8",
      }),
      `${getSafeFileName(run.name)}.json`,
    );
    setStatus(`Exported “${run.name}”.`);
    setError(undefined);
  }

  function chooseRun(key: string) {
    if (!key) return;
    onPauseReplay();
    onSelectRun(key);
  }

  function renderSavedRuns() {
    if (isLoading) {
      return (
        <p role="status" className="mt-3 text-sm text-slate-500">
          Loading saved runs…
        </p>
      );
    }
    if (savedRuns.length === 0) {
      return (
        <p className="mt-3 rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
          No saved runs for this probe yet. Save the current run or import a JSON file.
        </p>
      );
    }

    return (
      <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200">
        {savedRuns.map((run) => (
          <li
            key={run.id}
            className="flex flex-wrap items-center justify-between gap-3 p-3"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-800">{run.name}</p>
              <p className="mt-1 text-xs text-slate-500">
                {new Date(run.capturedAt).toLocaleString()} · {run.messages.length}{" "}
                {run.messages.length === 1 ? "message" : "messages"}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  chooseRun(`saved:${run.id}`);
                  setMode("replay");
                }}
                className="rounded-md border border-indigo-200 px-2.5 py-1.5 text-xs font-medium text-indigo-800 hover:bg-indigo-50"
              >
                Replay
              </button>
              <button
                type="button"
                onClick={() => exportRun(run)}
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Export
              </button>
              <button
                type="button"
                onClick={() => void deleteRun(run)}
                className="rounded-md border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="a2ui-express-run-workspace-title"
      onClose={() => {
        if (!dialogRef.current?.open) {
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          dialogRef.current?.close();
        }
      }}
      className="fixed left-1/2 top-1/2 m-0 h-[min(90dvh,52rem)] w-[min(80rem,calc(100vw-2rem))] max-w-none -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-slate-300 bg-white p-0 text-slate-950 shadow-2xl backdrop:bg-slate-950/35"
    >
      <div className="flex h-full min-h-0 flex-col">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="a2ui-express-run-workspace-title" className="text-lg font-semibold">
              Run workspace
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Replay saved activity or manage browser-local runs.
            </p>
          </div>
          <button
            type="button"
            autoFocus
            aria-label="Close run workspace"
            onClick={() => dialogRef.current?.close()}
            className="flex size-9 shrink-0 items-center justify-center rounded-lg text-xl leading-none text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            ×
          </button>
        </header>

        <div
          aria-label="Run workspace modes"
          className="flex shrink-0 gap-1 border-b border-slate-200 px-5 py-2"
          role="tablist"
        >
          <button
            id="run-workspace-replay-tab"
            type="button"
            role="tab"
            aria-selected={mode === "replay"}
            aria-controls="run-workspace-panel"
            onClick={() => setMode("replay")}
            className={`rounded-md px-3 py-2 text-sm font-medium ${
              mode === "replay"
                ? "bg-indigo-100 text-indigo-900"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Replay
          </button>
          <button
            id="run-workspace-manage-tab"
            type="button"
            role="tab"
            aria-selected={mode === "manage"}
            aria-controls="run-workspace-panel"
            onClick={() => {
              onPauseReplay();
              setMode("manage");
            }}
            className={`rounded-md px-3 py-2 text-sm font-medium ${
              mode === "manage"
                ? "bg-indigo-100 text-indigo-900"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Manage
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden p-5">
          {storageError ? (
            <p role="alert" className="mb-3 text-sm text-rose-700">
              {storageError}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="mb-3 text-sm text-rose-700">
              {error}
            </p>
          ) : null}
          {status ? (
            <p role="status" className="mb-3 text-sm text-emerald-700">
              {status}
            </p>
          ) : null}

          {mode === "replay" ? (
            <section
              id="run-workspace-panel"
              role="tabpanel"
              aria-labelledby="run-workspace-replay-tab"
              className="grid h-full min-h-0 gap-4 md:grid-cols-[minmax(13rem,0.72fr)_minmax(0,1.8fr)]"
            >
              <div className="min-h-0 space-y-4 overflow-y-auto">
                <div>
                  <label
                    htmlFor="run-workspace-replay-select"
                    className="flex flex-col gap-1 text-sm font-medium text-slate-700"
                  >
                    Saved run
                    <select
                      id="run-workspace-replay-select"
                      value={selectedRunKey}
                      disabled={isLoading || savedRuns.length === 0}
                      onChange={(event) => chooseRun(event.currentTarget.value)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-100"
                    >
                      <option value="">
                        {isLoading ? "Loading saved runs…" : "Choose a saved run"}
                      </option>
                      {savedRuns.map((run) => (
                        <option key={run.id} value={`saved:${run.id}`}>
                          {run.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {selectedRun ? (
                  <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-800">
                        Event {eventNumber} of {eventCount}
                      </p>
                      <span role="status" className="text-xs text-slate-500">
                        {isPlaying
                          ? "Playing · no agent call"
                          : "Saved messages · no agent call"}
                      </span>
                    </div>
                    <A2UIReplayPlaybackControls
                      currentIndex={currentEventIndex}
                      itemCount={eventCount}
                      itemLabel="Event"
                      sliderLabel="Saved run event"
                      isPlaying={isPlaying}
                      onReplayFromStart={onReplayFromStart}
                      onPause={onPauseReplay}
                      onMoveToItem={onMoveToEvent}
                      playLabel="Replay from start"
                      playButtonFirst={false}
                      showPosition={false}
                      wrapperClassName="space-y-2"
                      buttonClassName="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      playButtonClassName="rounded-md border border-indigo-300 bg-white px-3 py-1.5 text-xs font-medium text-indigo-800 hover:bg-indigo-50"
                      sliderClassName="w-full accent-indigo-700 disabled:opacity-50"
                    />
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-600">
                    {savedRuns.length === 0 ? (
                      <p>No saved runs to replay. Save or import one in Manage.</p>
                    ) : (
                      <p>Select a saved run to view its events and rendered surface.</p>
                    )}
                    <button
                      type="button"
                      onClick={() => setMode("manage")}
                      className="mt-3 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Open Manage
                    </button>
                  </div>
                )}
                <p className="text-xs leading-5 text-slate-500">
                  Replay reads the recording only. It does not call the agent or change
                  the active chat.
                </p>
              </div>

              <section
                aria-label="Rendered replay preview"
                className="flex min-h-0 min-w-0 flex-col"
              >
                <h3 className="mb-2 shrink-0 text-sm font-semibold text-slate-800">
                  Rendered preview
                </h3>
                <div className="min-h-0 min-w-0 flex-1 overflow-auto">{preview}</div>
              </section>
            </section>
          ) : (
            <div
              id="run-workspace-panel"
              role="tabpanel"
              aria-labelledby="run-workspace-manage-tab"
              className="h-full overflow-y-auto"
            >
              <section aria-labelledby="save-current-run-title">
                <h3 id="save-current-run-title" className="text-sm font-semibold">
                  Save current run
                </h3>
                <p className="mt-1 text-xs leading-5 text-slate-600">
                  Save the latest completed run for this probe. Saving does not call the
                  agent or start replay.
                </p>
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <label className="flex min-w-52 flex-1 flex-col gap-1 text-sm font-medium text-slate-700">
                    Run name
                    <input
                      value={runName}
                      onChange={(event) => setRunName(event.currentTarget.value)}
                      maxLength={100}
                      className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={!canSaveCurrentRun || isSaving || !runName.trim()}
                    onClick={() => void saveCurrentRun()}
                    className="rounded-md bg-indigo-700 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSaving ? "Saving…" : "Save current run"}
                  </button>
                </div>
                {!canSaveCurrentRun ? (
                  <p className="mt-2 text-xs text-slate-500">
                    Run a prompt and wait for its A2UI activity before saving.
                  </p>
                ) : null}
              </section>

              <section aria-labelledby="saved-runs-title" className="mt-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 id="saved-runs-title" className="text-sm font-semibold">
                    Saved runs{" "}
                    <span className="font-normal text-slate-500">
                      ({savedRuns.length})
                    </span>
                  </h3>
                  <div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Import JSON
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/json,.json"
                      aria-label="Import a saved A2UI run"
                      className="sr-only"
                      onChange={(event) => void importRun(event)}
                    />
                  </div>
                </div>
                {renderSavedRuns()}
              </section>

              <p className="mt-5 text-xs leading-5 text-slate-500">
                Saved runs stay in this browser profile’s IndexedDB for this site. They
                are not uploaded or synced. Exported JSON files remain on your device.
              </p>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
