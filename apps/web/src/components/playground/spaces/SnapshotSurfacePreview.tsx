import { GeneratedSurfacePreview } from "@/components/GeneratedSurfacePreview";
import { SnapshotComponentTree } from "@/components/playground/spaces/SnapshotComponentTree";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import type { A2UISnapshotFixture } from "@/lib/a2ui/snapshotFixtures";
import { SnapshotSourceDetails } from "./SnapshotSourceDetails";
import type { A2UIClientEventMessage } from "@copilotkit/a2ui-renderer";

export function SnapshotSurfacePreview({
  fixture,
  operations,
  surfaceId,
  previewThroughMessage,
  totalMessages,
  componentCount,
  theme,
  onThemeChange,
  onSelectComponent,
  onAction,
  lastAction,
}: {
  fixture: A2UISnapshotFixture;
  operations: A2UIOperation[];
  surfaceId: string;
  previewThroughMessage: number;
  totalMessages: number;
  componentCount: number;
  theme: "light" | "dark";
  onThemeChange: (theme: "light" | "dark") => void;
  onSelectComponent?: (componentId: string) => void;
  onAction?: (message: A2UIClientEventMessage) => void | Promise<void>;
  lastAction?: A2UIClientEventMessage;
}) {
  return (
    <section className="min-w-0" aria-labelledby="snapshot-preview-title">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h3 id="snapshot-preview-title" className="text-sm font-semibold">
          {previewThroughMessage < totalMessages
            ? `Live surface preview after message ${previewThroughMessage}`
            : "Live surface preview"}
        </h3>
        <div
          role="group"
          aria-label="Preview theme"
          className="flex rounded-lg border border-slate-200 p-0.5"
        >
          {(["light", "dark"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={theme === option}
              onClick={() => onThemeChange(option)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize ${
                theme === option
                  ? "bg-indigo-100 text-indigo-900"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
      <GeneratedSurfacePreview
        key={JSON.stringify(operations)}
        operations={operations}
        surfaceId={surfaceId}
        theme={theme}
        onAction={onAction}
      />
      <p role="status" className="mt-2 text-sm text-slate-600">
        {previewThroughMessage} messages · {componentCount} components
      </p>
      <div className="mt-4">
        <SnapshotComponentTree
          operations={operations}
          onSelectComponent={onSelectComponent}
        />
      </div>
      {lastAction?.userAction ? (
        <details className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
          <summary className="cursor-pointer text-sm font-medium text-slate-700">
            Last interaction · {lastAction.userAction.name}
          </summary>
          <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-slate-700">
            {JSON.stringify(lastAction.userAction, null, 2)}
          </pre>
        </details>
      ) : null}
      <SnapshotSourceDetails fixture={fixture} />
    </section>
  );
}
