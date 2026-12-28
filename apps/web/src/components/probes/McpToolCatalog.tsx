import type { McpToolDefinition } from "@/lib/probes/mcpTools";

type McpToolCatalogProps = {
  tools: McpToolDefinition[];
  server?: { name?: string; version?: string };
  instructions?: string;
  selectedToolName: string;
  isDiscovering: boolean;
  onSelectTool: (name: string) => void;
};

export function McpToolCatalog({
  tools,
  server,
  instructions,
  selectedToolName,
  isDiscovering,
  onSelectTool,
}: McpToolCatalogProps) {
  return (
    <section className="rounded-xl border border-slate-200 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-950">Discovered tools</h2>
        <span className="text-xs text-slate-500">
          {tools.length} {tools.length === 1 ? "tool" : "tools"} available
        </span>
      </div>

      {server ? (
        <p className="mt-3 font-mono text-xs text-slate-500">
          {server.name} {server.version}
        </p>
      ) : null}
      {instructions ? (
        <p className="mt-2 text-xs leading-5 text-slate-600">{instructions}</p>
      ) : null}
      {isDiscovering && tools.length === 0 ? (
        <p role="status" className="mt-3 text-sm text-slate-500">
          Connecting to the Agent Tools MCP server…
        </p>
      ) : null}
      {!isDiscovering && tools.length === 0 ? (
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Start Agent Tools MCP using Required services above, then refresh tool
          discovery.
        </p>
      ) : null}

      <ul className="mt-4 space-y-2">
        {tools.map((tool) => (
          <li key={tool.name}>
            <button
              type="button"
              aria-pressed={selectedToolName === tool.name}
              onClick={() => onSelectTool(tool.name)}
              className={`w-full rounded-lg border p-3 text-left transition ${
                selectedToolName === tool.name
                  ? "border-indigo-300 bg-indigo-50"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <span className="block font-mono text-sm font-semibold text-slate-900">
                {tool.title ?? tool.name}
              </span>
              <span className="mt-1 block text-xs leading-5 text-slate-600">
                {tool.description || "No description provided."}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
