import type { McpCallState, McpToolCallResult } from "@/lib/probes/mcpTools";
import { formatMcpJson } from "./mcpJson";

type McpToolResultProps = {
  callState: McpCallState;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readableResult(result: McpToolCallResult): string {
  const structured = result.structuredContent;
  if (isRecord(structured) && typeof structured.response === "string") {
    const surfaces = Array.isArray(structured.a2ui_surfaces)
      ? structured.a2ui_surfaces.filter(
          (surface): surface is string => typeof surface === "string",
        )
      : [];
    return surfaces.length > 0
      ? `${structured.response}\n\nA2UI surfaces: ${surfaces.join(", ")}`
      : structured.response;
  }

  if (structured !== undefined) {
    return formatMcpJson(structured);
  }

  const textBlocks = (result.content ?? [])
    .filter((block) => block.type === "text" && typeof block.text === "string")
    .map((block) => block.text as string);
  if (textBlocks.length === 0) {
    return formatMcpJson(result.content ?? []);
  }

  return textBlocks
    .map((text) => {
      try {
        return formatMcpJson(JSON.parse(text));
      } catch {
        return text;
      }
    })
    .join("\n\n");
}

export function McpToolResult({ callState }: McpToolResultProps) {
  return (
    <section
      aria-labelledby="mcp-tool-result-heading"
      className={`rounded-xl border p-5 ${
        callState.result.isError
          ? "border-rose-200 bg-rose-50"
          : "border-slate-200 bg-white"
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="mcp-tool-result-heading"
          className="text-lg font-semibold text-slate-950"
        >
          {callState.result.isError ? "Tool returned an error" : "Tool result"}
        </h2>
        <span className="font-mono text-xs text-slate-500">
          {callState.toolName} · {callState.durationMs} ms
        </span>
      </div>
      <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-950 p-4 font-mono text-sm leading-6 text-slate-100">
        {readableResult(callState.result)}
      </pre>
      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-medium text-slate-700">
          Raw MCP result
        </summary>
        <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-slate-50 p-3 font-mono text-xs leading-5 text-slate-700">
          {formatMcpJson(callState.result)}
        </pre>
      </details>
    </section>
  );
}
