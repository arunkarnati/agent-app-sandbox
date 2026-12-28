import { useState } from "react";
import type { RefObject } from "react";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import type { SnapshotSourceError } from "@/lib/a2ui/snapshotValidation";

export function SnapshotJsonEditor({
  fixtureId,
  source,
  operations,
  error,
  messageCount,
  componentCount,
  onChange,
  onReset,
  editorRef,
}: {
  fixtureId: string;
  source: string;
  operations: A2UIOperation[];
  error?: SnapshotSourceError;
  messageCount: number;
  componentCount: number;
  onChange: (source: string) => void;
  onReset: () => void;
  editorRef: RefObject<HTMLTextAreaElement | null>;
}) {
  const [copyStatus, setCopyStatus] = useState("");

  function copyOperations() {
    const clipboard = navigator.clipboard;
    if (!clipboard) {
      setCopyStatus("Clipboard access is unavailable.");
      return;
    }
    void clipboard
      .writeText(JSON.stringify(operations, null, 2))
      .then(() => setCopyStatus("Copied operations JSON."))
      .catch(() => setCopyStatus("Could not copy operations JSON."));
  }

  function exportOperations() {
    const file = new Blob([JSON.stringify(operations, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fixtureId}-edited.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <section className="min-w-0" aria-labelledby="snapshot-editor-title">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h3 id="snapshot-editor-title" className="text-sm font-semibold">
          A2UI operations JSON
        </h3>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={Boolean(error)}
            onClick={copyOperations}
            className="text-sm font-medium text-indigo-700 hover:text-indigo-900 disabled:opacity-50"
          >
            Copy JSON
          </button>
          <button
            type="button"
            disabled={Boolean(error)}
            onClick={exportOperations}
            className="text-sm font-medium text-indigo-700 hover:text-indigo-900 disabled:opacity-50"
          >
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => {
              onReset();
              setCopyStatus("");
            }}
            className="text-sm font-medium text-indigo-700 hover:text-indigo-900"
          >
            Reset to fixture
          </button>
        </div>
      </div>
      <textarea
        ref={editorRef}
        aria-label="Editable A2UI operations JSON"
        aria-invalid={Boolean(error)}
        value={source}
        onChange={(event) => onChange(event.currentTarget.value)}
        spellCheck={false}
        className="min-h-[32rem] w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
      />
      {error ? (
        <div className="mt-2 space-y-1">
          <p role="alert" className="text-sm text-rose-700">
            {error.error}
          </p>
          {error.offset !== undefined ? (
            <button
              type="button"
              onClick={() => {
                const offset = error.offset;
                if (offset === undefined) return;
                editorRef.current?.focus();
                editorRef.current?.setSelectionRange(offset, offset);
              }}
              className="text-sm font-medium text-indigo-700 hover:text-indigo-900"
            >
              {error.operationNumber
                ? `Jump to operation ${error.operationNumber}`
                : "Jump to JSON error"}
            </button>
          ) : null}
          <p role="status" className="text-sm text-amber-700">
            Showing last valid preview · {messageCount} messages · {componentCount}{" "}
            components
          </p>
        </div>
      ) : (
        <p role="status" className="mt-2 text-sm text-emerald-700">
          Preview current · {messageCount} messages · {componentCount} components
        </p>
      )}
      {copyStatus ? (
        <p role="status" className="mt-2 text-sm text-slate-600">
          {copyStatus}
        </p>
      ) : null}
    </section>
  );
}
