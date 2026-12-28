"use client";

import type { Message } from "@ag-ui/client";
import { downloadBlob } from "@/lib/browser/downloadBlob";
import { getLatestA2UIRun } from "./runCapture";

export function ExportA2UIRunButton({ messages }: { messages: Message[] }) {
  const run = getLatestA2UIRun(messages);

  function exportRun() {
    if (!run) return;

    // Keep run capture local and user-initiated; the app does not persist it.
    const file = new Blob(
      [
        JSON.stringify(
          {
            exported_at: new Date().toISOString(),
            ...run,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    downloadBlob(file, `a2ui-run-${Date.now()}.json`);
  }

  return (
    <button
      type="button"
      className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
      disabled={!run}
      title={run ? "Download the current A2UI run as JSON" : "Run an A2UI prompt first"}
      onClick={exportRun}
    >
      Download current A2UI run
    </button>
  );
}
