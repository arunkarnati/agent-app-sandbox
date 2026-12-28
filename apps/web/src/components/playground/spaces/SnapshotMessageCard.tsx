import type { summarizeSnapshotMessages } from "@/lib/a2ui/snapshotFlow";

type SnapshotMessage = ReturnType<typeof summarizeSnapshotMessages>[number];

export function SnapshotMessageCard({
  message,
  isSelected,
  onSelectComponent,
  onSelectDataPath,
  onSelectMessage,
}: {
  message: SnapshotMessage;
  isSelected: boolean;
  onSelectComponent?: (componentId: string) => void;
  onSelectDataPath?: (messageNumber: number, path: string) => void;
  onSelectMessage?: (messageNumber: number) => void;
}) {
  return (
    <li
      className={`min-w-0 rounded-xl border p-4 ${
        isSelected ? "border-indigo-400 bg-indigo-50/50" : "border-slate-200 bg-white"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
          Message {message.number}
        </span>
        <code className="rounded bg-slate-100 px-2 py-1 text-xs text-slate-700">
          {message.operationName}
        </code>
      </div>
      <h4 className="mt-3 font-medium text-slate-900">{message.label}</h4>
      <p className="mt-1 text-sm leading-5 text-slate-600">{message.description}</p>
      <button
        type="button"
        aria-pressed={isSelected}
        onClick={() => onSelectMessage?.(message.number)}
        className="mt-3 text-xs font-semibold text-indigo-700 hover:text-indigo-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        Preview after message {message.number}
      </button>
      {message.contents.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {message.contents.map((content) => (
            <li
              key={content}
              className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-800"
            >
              {content}
            </li>
          ))}
        </ul>
      )}
      {message.components.length > 0 && (
        <ul
          className="mt-3 flex flex-wrap gap-2"
          aria-label={`Components in message ${message.number}`}
        >
          {message.components.map((component) => (
            <li key={component.id}>
              <button
                type="button"
                onClick={() => onSelectComponent?.(component.id)}
                className="rounded-full border border-indigo-200 px-2.5 py-1 text-xs font-medium text-indigo-800 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                <span>
                  {component.id} · {component.type}
                </span>
                {component.bindings.length > 0 ? (
                  <span className="text-[10px] font-normal text-indigo-600">
                    {component.bindings.join(" · ")}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}
      {message.dataPath || message.hasDataValue ? (
        <div className="mt-3 space-y-2">
          {message.dataPath ? (
            <button
              type="button"
              onClick={() => onSelectDataPath?.(message.number, message.dataPath!)}
              className="rounded-full border border-emerald-200 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            >
              Data path · {message.dataPath}
            </button>
          ) : null}
          {message.hasDataValue ? (
            <details className="rounded-lg border border-slate-200 bg-slate-50 p-2">
              <summary className="cursor-pointer text-xs font-medium text-slate-700">
                {message.operationName === "createSurface"
                  ? "Initial data model"
                  : "Updated value"}
              </summary>
              <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-slate-700">
                {formatDataValue(message.dataValue)}
              </pre>
            </details>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function formatDataValue(value: unknown) {
  if (typeof value === "string") return value;
  return JSON.stringify(value, null, 2) ?? "undefined";
}
