"use client";

import type { ReplayRunEntry } from "@/lib/a2ui/replay/useReplayRunController";
import type { ReactNode } from "react";

type A2UIReplayCaptureControlsProps = {
  entries: ReplayRunEntry[];
  selectedKey: string;
  onSelect: (key: string) => void;
  runName: string;
  onRunNameChange: (name: string) => void;
  canSave: boolean;
  onSave: () => void;
  isLoading: boolean;
  error?: string;
  status?: string;
  selectionLabel?: string;
  saveLabel?: string;
  optionLabel?: (entry: ReplayRunEntry) => string;
  actions?: ReactNode;
  footer?: ReactNode;
};

export function A2UIReplayCaptureControls({
  entries,
  selectedKey,
  onSelect,
  runName,
  onRunNameChange,
  canSave,
  onSave,
  isLoading,
  error,
  status,
  selectionLabel = "Replay run",
  saveLabel = "Save thread",
  optionLabel = (entry) => entry.run.name,
  actions,
  footer,
}: A2UIReplayCaptureControlsProps) {
  return (
    <div className="mt-4 grid shrink-0 gap-3 rounded-xl border border-slate-200 bg-white p-4 xl:grid-cols-[minmax(14rem,1fr)_minmax(18rem,2fr)]">
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        {selectionLabel}
        <select
          id="replay-run-selection"
          name="replayRunSelection"
          value={selectedKey}
          onChange={(event) => onSelect(event.currentTarget.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <optgroup label="Built-in synthetic threads">
            {entries
              .filter((entry) => entry.source === "built-in")
              .map((entry) => (
                <option key={entry.key} value={entry.key}>
                  {optionLabel(entry)}
                </option>
              ))}
          </optgroup>
          <optgroup label="Saved in this browser">
            {entries
              .filter((entry) => entry.source === "saved")
              .map((entry) => (
                <option key={entry.key} value={entry.key}>
                  {optionLabel(entry)}
                </option>
              ))}
          </optgroup>
        </select>
      </label>

      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm font-medium text-slate-700">
          Save current chat as
          <input
            id="replay-run-name"
            name="replayRunName"
            value={runName}
            onChange={(event) => onRunNameChange(event.currentTarget.value)}
            maxLength={100}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
        <button
          type="button"
          disabled={!canSave}
          onClick={onSave}
          className="rounded-md bg-indigo-700 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saveLabel}
        </button>
        {actions}
      </div>

      {isLoading ? (
        <p role="status" className="text-xs text-slate-500 xl:col-span-2">
          Loading saved threads…
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs text-rose-700 xl:col-span-2">
          {error}
        </p>
      ) : null}
      {status ? (
        <p role="status" className="text-xs text-indigo-700 xl:col-span-2">
          {status}
        </p>
      ) : null}
      {footer ? <div className="xl:col-span-2">{footer}</div> : null}
    </div>
  );
}
