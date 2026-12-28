"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";
import { JsonPreview } from "@/components/shared/JsonPreview";
import { getProbeDefinitionForContextBoundTool } from "@/lib/probes/probeCatalog";

const toolSchema = z.object({
  name: z.string(),
  description: z.string(),
  parameters_schema: z.record(z.string(), z.unknown()),
  directly_invocable: z.boolean(),
  invocation_note: z.string(),
});

const agentSchema = z.object({
  id: z.string(),
  label: z.string(),
  tools: z.array(toolSchema),
  catalog_note: z.string(),
});

const catalogSchema = z.object({ agents: z.array(agentSchema) });
type AgentTool = z.infer<typeof toolSchema>;
type AgentOption = z.infer<typeof agentSchema>;

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  return value as Record<string, unknown>;
}

function starterValue(schema: Record<string, unknown>): unknown {
  if ("const" in schema) return schema.const;
  if (Array.isArray(schema.enum) && schema.enum.length > 0) return schema.enum[0];
  if ("default" in schema) return schema.default;
  if (Array.isArray(schema.examples) && schema.examples.length > 0)
    return schema.examples[0];

  switch (schema.type) {
    case "array":
      return [];
    case "boolean":
      return false;
    case "integer":
    case "number":
      return 0;
    case "object":
      return {};
    case "string":
      return "";
    default:
      return null;
  }
}

function getStarterArguments(tool: AgentTool): string {
  const properties = asRecord(tool.parameters_schema.properties) ?? {};
  const values = Object.fromEntries(
    Object.entries(properties).map(([name, propertySchema]) => [
      name,
      starterValue(asRecord(propertySchema) ?? {}),
    ]),
  );
  return JSON.stringify(values, null, 2);
}

function getRequiredProperties(tool: AgentTool): string[] {
  const properties = asRecord(tool.parameters_schema.properties) ?? {};
  const required = Array.isArray(tool.parameters_schema.required)
    ? tool.parameters_schema.required.filter(
        (value): value is string => typeof value === "string",
      )
    : [];
  return required.map((name) => {
    const property = asRecord(properties[name]);
    const description =
      property && typeof property.description === "string"
        ? ` — ${property.description}`
        : "";
    return `${name}${description}`;
  });
}

export function AgentToolsWorkbenchProbe() {
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [selectedToolName, setSelectedToolName] = useState("");
  const [argumentsJson, setArgumentsJson] = useState("{}");
  const [result, setResult] = useState<unknown>();
  const [error, setError] = useState<string>();
  const [isLoading, setIsLoading] = useState(true);
  const [isInvoking, setIsInvoking] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCatalog() {
      try {
        const body = await fetchJsonResponse<unknown>(
          "/api/probes/agent-tools",
          { cache: "no-store", signal: controller.signal },
          "Could not load Agent API tools.",
        );

        const parsed = catalogSchema.safeParse(body);
        if (!parsed.success)
          throw new Error("Agent API returned an invalid tool catalog.");

        setAgents(parsed.data.agents);
        const firstAgent = parsed.data.agents[0];
        if (firstAgent) {
          setSelectedAgentId(firstAgent.id);
          const firstTool = firstAgent.tools[0];
          if (firstTool) {
            setSelectedToolName(firstTool.name);
            setArgumentsJson(getStarterArguments(firstTool));
          }
        }
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load the Agent API tool catalog.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    void loadCatalog();
    return () => controller.abort();
  }, []);

  const selectedAgent = agents.find((agent) => agent.id === selectedAgentId);
  const selectedTool = selectedAgent?.tools.find(
    (tool) => tool.name === selectedToolName,
  );
  const owningProbe =
    selectedTool && !selectedTool.directly_invocable
      ? getProbeDefinitionForContextBoundTool(selectedTool.name)
      : undefined;

  if (isLoading) {
    return (
      <p role="status" className="text-sm text-slate-500">
        Loading agents and tools…
      </p>
    );
  }

  if (error && agents.length === 0) {
    return (
      <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
        {error}
      </p>
    );
  }

  function selectAgent(agentId: string) {
    const agent = agents.find((item) => item.id === agentId);
    const firstTool = agent?.tools[0];
    setSelectedAgentId(agentId);
    setSelectedToolName(firstTool?.name ?? "");
    setArgumentsJson(firstTool ? getStarterArguments(firstTool) : "{}");
    setResult(undefined);
    setError(undefined);
  }

  function selectTool(tool: AgentTool) {
    setSelectedToolName(tool.name);
    setArgumentsJson(getStarterArguments(tool));
    setResult(undefined);
    setError(undefined);
  }

  async function invokeTool() {
    setError(undefined);
    setResult(undefined);
    let parsedArguments: unknown;
    try {
      parsedArguments = JSON.parse(argumentsJson);
    } catch {
      setError("Arguments must be valid JSON.");
      return;
    }
    if (
      !parsedArguments ||
      typeof parsedArguments !== "object" ||
      Array.isArray(parsedArguments)
    ) {
      setError("Arguments must be a JSON object.");
      return;
    }
    if (!selectedAgent || !selectedTool) return;

    setIsInvoking(true);
    try {
      const body = await fetchJsonResponse<unknown>(
        "/api/probes/agent-tools",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            agent_id: selectedAgent.id,
            tool_name: selectedTool.name,
            arguments: parsedArguments,
          }),
        },
        "The tool call failed.",
      );

      const parsed = z.object({ result: z.unknown() }).safeParse(body);
      if (!parsed.success)
        throw new Error("Agent API returned an invalid tool result.");
      setResult(parsed.data.result);
    } catch (invokeError) {
      setError(
        invokeError instanceof Error ? invokeError.message : "The tool call failed.",
      );
    } finally {
      setIsInvoking(false);
    }
  }

  return (
    <section aria-labelledby="agent-tools-title" className="space-y-5">
      <header className="border-b border-slate-200 pb-4">
        <h1 id="agent-tools-title" className="text-2xl font-semibold">
          Inspect and call Agent API tools
        </h1>
      </header>

      <div className="grid min-h-0 gap-5 xl:grid-cols-[minmax(15rem,0.72fr)_minmax(0,1.5fr)]">
        <section
          aria-label="Select an agent and tool"
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-4"
        >
          <label className="block text-sm font-medium text-slate-700">
            Agent
            <select
              value={selectedAgentId}
              onChange={(event) => selectAgent(event.currentTarget.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.label}
                </option>
              ))}
            </select>
          </label>
          <div>
            <h2 className="mb-2 text-sm font-semibold text-slate-900">
              Registered tools
            </h2>
            {selectedAgent?.tools.length ? (
              <ul className="space-y-2">
                {selectedAgent.tools.map((tool) => (
                  <li key={tool.name}>
                    <button
                      type="button"
                      aria-pressed={selectedTool?.name === tool.name}
                      onClick={() => selectTool(tool)}
                      className={`w-full rounded-lg border p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                        selectedTool?.name === tool.name
                          ? "border-indigo-500 bg-indigo-50"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <span className="block break-all font-mono text-sm font-medium text-slate-900">
                        {tool.name}
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-slate-600">
                        {tool.directly_invocable
                          ? "Direct call available"
                          : "Agent run required"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">
                {selectedAgent?.catalog_note ||
                  "This agent has no statically registered tools in the Agent API."}
              </p>
            )}
          </div>
        </section>

        <section
          aria-label="Tool details and invocation"
          className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4"
        >
          {selectedTool ? (
            <>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="break-all font-mono text-lg font-semibold text-slate-950">
                    {selectedTool.name}
                  </h2>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                    {selectedTool.directly_invocable
                      ? "Direct invocation"
                      : "Agent run required"}
                  </span>
                </div>
                {selectedTool.description ? (
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {selectedTool.description}
                  </p>
                ) : null}
                {!selectedTool.directly_invocable ? (
                  <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                    {owningProbe ? (
                      <>
                        Use the probe&apos;s Chat panel to call this tool:{" "}
                        <Link
                          href={owningProbe.href}
                          className="font-medium underline underline-offset-2"
                        >
                          Open {owningProbe.title}
                        </Link>
                        .
                      </>
                    ) : (
                      selectedTool.invocation_note
                    )}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <label
                    htmlFor="agent-tool-arguments"
                    className="text-sm font-semibold text-slate-900"
                  >
                    Arguments (JSON)
                  </label>
                  <button
                    type="button"
                    onClick={() => setArgumentsJson(getStarterArguments(selectedTool))}
                    className="text-xs font-medium text-indigo-700 underline"
                  >
                    Reset starter JSON
                  </button>
                </div>
                <p className="text-xs leading-5 text-slate-500">
                  Edit the JSON to provide arguments. Examples and defaults are used
                  when the schema provides them; otherwise the starter shows
                  placeholders.
                </p>
                <textarea
                  id="agent-tool-arguments"
                  value={argumentsJson}
                  onChange={(event) => setArgumentsJson(event.currentTarget.value)}
                  spellCheck={false}
                  aria-describedby="agent-tool-required-fields"
                  className="min-h-56 w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                />
                <p id="agent-tool-required-fields" className="text-xs text-slate-600">
                  <span className="font-semibold">Required:</span>{" "}
                  {getRequiredProperties(selectedTool).join(" · ") || "none"}
                </p>
                <details className="rounded-lg border border-slate-200">
                  <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-slate-700">
                    View full JSON schema
                  </summary>
                  <div className="max-h-72 overflow-auto p-2">
                    <JsonPreview value={selectedTool.parameters_schema} />
                  </div>
                </details>
              </div>

              {selectedTool.directly_invocable ? (
                <button
                  type="button"
                  disabled={isInvoking}
                  onClick={() => void invokeTool()}
                  className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:cursor-wait disabled:opacity-60"
                >
                  {isInvoking ? "Invoking tool…" : "Invoke tool"}
                </button>
              ) : null}
              {error ? (
                <p
                  role="alert"
                  className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900"
                >
                  {error}
                </p>
              ) : null}
              {result !== undefined ? (
                <section aria-label="Tool result">
                  <h3 className="mb-2 text-sm font-semibold text-slate-900">Result</h3>
                  <JsonPreview value={result} />
                </section>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-slate-500">
              Select a tool to inspect its input schema.
            </p>
          )}
        </section>
      </div>
    </section>
  );
}
