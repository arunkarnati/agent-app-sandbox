import type { McpToolDefinition } from "@/lib/probes/mcpTools";
import { ServiceDependencyControls } from "@/components/services/ServiceDependencyControls";
import { formatMcpJson } from "./mcpJson";

type McpToolCallFormProps = {
  selectedTool?: McpToolDefinition;
  argumentsJson: string;
  isCalling: boolean;
  isDiscovering: boolean;
  onArgumentsChange: (value: string) => void;
  onCall: () => void;
  onLoadExample: () => void;
};

export function McpToolCallForm({
  selectedTool,
  argumentsJson,
  isCalling,
  isDiscovering,
  onArgumentsChange,
  onCall,
  onLoadExample,
}: McpToolCallFormProps) {
  return (
    <div className="rounded-xl border border-slate-200 p-5">
      <h2 className="text-lg font-semibold text-slate-950">Manual call</h2>
      {selectedTool && (
        <>
          <label
            htmlFor="mcp-tool-arguments"
            className="mt-4 block text-sm font-medium text-slate-700"
          >
            JSON arguments for <code>{selectedTool.name}</code>
          </label>
          <textarea
            id="mcp-tool-arguments"
            value={argumentsJson}
            onChange={(event) => onArgumentsChange(event.target.value)}
            rows={7}
            spellCheck={false}
            className="mt-2 w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-sm leading-6 text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isCalling || isDiscovering}
              onClick={onCall}
              className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:cursor-wait disabled:opacity-50"
            >
              {isCalling ? "Calling…" : "Call tool"}
            </button>
            <button
              type="button"
              disabled={isCalling}
              onClick={onLoadExample}
              className="text-sm font-medium text-indigo-700 hover:underline disabled:opacity-50"
            >
              Load example arguments
            </button>
          </div>
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-medium text-slate-700">
              Input schema
            </summary>
            <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-slate-50 p-3 font-mono text-xs leading-5 text-slate-700">
              {formatMcpJson(selectedTool.inputSchema)}
            </pre>
          </details>
        </>
      )}
      {!selectedTool && (
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Discover the running MCP server to choose a tool.
        </p>
      )}
      {selectedTool?.name === "run_agent" ? (
        <div className="mt-4 space-y-3">
          <p className="rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">
            <code>run_agent</code> also needs a ready Agent API and configured model
            credentials. It returns an A2UI surface summary; this probe does not render
            the surface. Listing lookup tools do not call the model.
          </p>
          <ServiceDependencyControls dependencies={[{ serviceId: "agent-api" }]} />
        </div>
      ) : null}
    </div>
  );
}
