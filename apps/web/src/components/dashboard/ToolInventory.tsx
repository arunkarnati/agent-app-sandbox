import type { ToolInventoryData } from "@/lib/services/types";

export default function ToolInventory({
  title,
  tools,
  error,
}: ToolInventoryData & { title: string }) {
  return (
    <details className="mt-4 rounded-xl border border-slate-200 p-3">
      <summary className="cursor-pointer text-sm font-medium">
        {title} <span className="text-slate-500">({tools.length})</span>
      </summary>
      {error ? <p className="mt-3 text-xs leading-5 text-amber-800">{error}</p> : null}
      {tools.length > 0 && (
        <ul className="mt-3 space-y-3">
          {tools.map((tool) => (
            <li key={tool.name}>
              <code className="text-xs font-semibold text-slate-800">{tool.name}</code>
              <p className="mt-0.5 text-xs leading-5 text-slate-600">
                {tool.description}
              </p>
            </li>
          ))}
        </ul>
      )}
      {tools.length === 0 && !error && (
        <p className="mt-3 text-xs text-slate-500">
          Start the service to load its tools.
        </p>
      )}
    </details>
  );
}
