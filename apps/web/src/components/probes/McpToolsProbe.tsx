"use client";

import { useEffect, useState } from "react";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";
import { McpToolCallForm } from "./McpToolCallForm";
import { McpToolCatalog } from "./McpToolCatalog";
import { McpToolResult } from "./McpToolResult";
import { McpRunAgentTraceWalkthrough } from "./McpRunAgentTraceWalkthrough";
import { formatMcpJson } from "./mcpJson";
import { ProbeTabs } from "@/components/shared/ProbeTabs";
import type {
  McpCallState,
  McpServerInventory,
  McpToolCallResult,
} from "@/lib/probes/mcpTools";

const EXAMPLE_ARGUMENTS: Record<string, Record<string, unknown>> = {
  get_sample_sale_listing: { record_id: "LISTING-1" },
  run_agent: {
    prompt:
      "Use the listing-brief skill to write a concise factual brief for LISTING-1 from sample-sale-listings-v1 and show it as an A2UI card.",
  },
};

async function fetchMcpInventory(): Promise<McpServerInventory> {
  return fetchJsonResponse<McpServerInventory>(
    "/api/probes/mcp-tools",
    { cache: "no-store" },
    "Could not discover Agent Tools MCP.",
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function McpToolsProbe() {
  const [inventory, setInventory] = useState<McpServerInventory>();
  const [selectedToolName, setSelectedToolName] = useState("");
  const [argumentsJson, setArgumentsJson] = useState("{}");
  const [callState, setCallState] = useState<McpCallState>();
  const [isDiscovering, setIsDiscovering] = useState(true);
  const [isCalling, setIsCalling] = useState(false);
  const [error, setError] = useState("");
  const [runAgentStartedAt, setRunAgentStartedAt] = useState<number>();

  const selectedTool = inventory?.tools.find((tool) => tool.name === selectedToolName);

  async function discoverTools() {
    setIsDiscovering(true);
    setError("");

    try {
      const nextInventory = await fetchMcpInventory();
      setInventory(nextInventory);
      setSelectedToolName((currentName) =>
        nextInventory.tools.some((tool) => tool.name === currentName)
          ? currentName
          : (nextInventory.tools[0]?.name ?? ""),
      );
    } catch (loadError) {
      setInventory(undefined);
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Could not discover tools from the MCP server.",
      );
    } finally {
      setIsDiscovering(false);
    }
  }

  useEffect(() => {
    let isActive = true;
    void fetchMcpInventory()
      .then((nextInventory) => {
        if (!isActive) {
          return;
        }
        setInventory(nextInventory);
        setSelectedToolName((currentName) =>
          nextInventory.tools.some((tool) => tool.name === currentName)
            ? currentName
            : (nextInventory.tools[0]?.name ?? ""),
        );
      })
      .catch((loadError: unknown) => {
        if (!isActive) {
          return;
        }
        setInventory(undefined);
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not discover tools from the MCP server.",
        );
      })
      .finally(() => {
        if (isActive) {
          setIsDiscovering(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, []);

  function selectTool(name: string) {
    setSelectedToolName(name);
    setArgumentsJson(formatMcpJson(EXAMPLE_ARGUMENTS[name] ?? {}));
    setCallState(undefined);
    setRunAgentStartedAt(undefined);
  }

  async function callSelectedTool() {
    if (!selectedTool) {
      return;
    }

    let args: unknown;
    try {
      args = JSON.parse(argumentsJson);
    } catch {
      setError("Arguments must be valid JSON.");
      return;
    }

    if (!isRecord(args)) {
      setError("Arguments must be a JSON object.");
      return;
    }

    setIsCalling(true);
    setError("");
    const startedAt = performance.now();
    const requestStartedAt = Date.now();
    setRunAgentStartedAt(undefined);

    try {
      const body = await fetchJsonResponse<{
        result?: McpToolCallResult;
      }>(
        "/api/probes/mcp-tools",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: selectedTool.name, arguments: args }),
        },
        "The MCP tool call failed.",
      );
      if (!body.result) throw new Error("The MCP server returned no tool result.");

      setCallState({
        toolName: selectedTool.name,
        durationMs: Math.round(performance.now() - startedAt),
        result: body.result,
      });
      if (selectedTool.name === "run_agent") {
        setRunAgentStartedAt(requestStartedAt);
      }
    } catch (callError) {
      setError(
        callError instanceof Error ? callError.message : "The MCP tool call failed.",
      );
    } finally {
      setIsCalling(false);
    }
  }

  return (
    <section
      aria-labelledby="mcp-tools-heading"
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <header className="flex shrink-0 flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-indigo-700">
            Model Context Protocol
          </p>
          <h1
            id="mcp-tools-heading"
            className="mt-3 text-3xl font-semibold tracking-tight text-slate-950"
          >
            Discover and call MCP tools
          </h1>
        </div>
        <button
          type="button"
          disabled={isDiscovering || isCalling}
          onClick={() => void discoverTools()}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-50"
        >
          {isDiscovering ? "Discovering…" : "Refresh tools"}
        </button>
      </header>

      <ProbeTabs
        idPrefix="mcp-tools"
        label="MCP tools sections"
        defaultTabId="browse"
        tabs={[
          {
            id: "browse",
            label: "Browse tools",
            content: (
              <McpToolCatalog
                tools={inventory?.tools ?? []}
                server={inventory?.server}
                instructions={inventory?.instructions}
                selectedToolName={selectedToolName}
                isDiscovering={isDiscovering}
                onSelectTool={selectTool}
              />
            ),
          },
          {
            id: "call",
            label: "Call / result",
            content: (
              <section className="space-y-5">
                <McpToolCallForm
                  selectedTool={selectedTool}
                  argumentsJson={argumentsJson}
                  isCalling={isCalling}
                  isDiscovering={isDiscovering}
                  onArgumentsChange={setArgumentsJson}
                  onCall={() => void callSelectedTool()}
                  onLoadExample={() => {
                    if (selectedTool) {
                      setArgumentsJson(
                        formatMcpJson(EXAMPLE_ARGUMENTS[selectedTool.name] ?? {}),
                      );
                    }
                  }}
                />
                {error ? (
                  <p
                    role="alert"
                    className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
                  >
                    {error}
                  </p>
                ) : null}
                {callState ? <McpToolResult callState={callState} /> : null}
                {selectedTool?.name === "run_agent" ? (
                  <McpRunAgentTraceWalkthrough runStartedAt={runAgentStartedAt} />
                ) : null}
              </section>
            ),
          },
        ]}
      />
    </section>
  );
}
