import { useState } from "react";
import { DeveloperToolHeading } from "./DeveloperToolHeading";
import type { A2UIDeveloperToolHandoff } from "@/lib/a2ui/developerToolHandoff";

type ToolPayloadHandoff = Extract<A2UIDeveloperToolHandoff, { kind: "tool-payload" }>;

export function InspectPayloadTool({ payload }: { payload: ToolPayloadHandoff }) {
  const originalPayload = JSON.stringify(
    {
      toolName: payload.toolName,
      toolCallId: payload.toolCallId,
      parameters: payload.parameters,
      ...(payload.result !== undefined ? { result: payload.result } : {}),
    },
    null,
    2,
  );
  const [payloadText, setPayloadText] = useState(originalPayload);
  const [error, setError] = useState<string>();

  function formatPayload() {
    try {
      setPayloadText(JSON.stringify(JSON.parse(payloadText), null, 2));
      setError(undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Payload must be valid JSON.");
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <DeveloperToolHeading
        title="Edit payload JSON"
        description="Edit a copied payload from chat or an A2UI activity. Changes stay in this editor and do not rerun the source action."
      />
      <p className="text-xs text-slate-500">
        Source <code>{payload.toolName}</code> · ID <code>{payload.toolCallId}</code>
      </p>
      <p className="shrink-0 text-xs text-slate-500">
        Source <code>{payload.toolName}</code> · ID <code>{payload.toolCallId}</code>
      </p>
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={formatPayload}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Format JSON
        </button>
        <button
          type="button"
          onClick={() => {
            setPayloadText(originalPayload);
            setError(undefined);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Restore original
        </button>
        {error ? (
          <p role="alert" className="text-sm text-rose-700">
            Invalid JSON: {error}
          </p>
        ) : null}
      </div>
      <label className="flex min-h-0 flex-1 flex-col text-sm font-medium text-slate-700">
        Payload JSON
        <textarea
          aria-label="Editable payload JSON"
          value={payloadText}
          onChange={(event) => {
            setPayloadText(event.target.value);
            setError(undefined);
          }}
          spellCheck={false}
          className="mt-1 min-h-32 w-full flex-1 resize-none overflow-y-scroll rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        />
      </label>
    </div>
  );
}
