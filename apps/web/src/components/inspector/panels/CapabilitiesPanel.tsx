import { useEffect, useState } from "react";
import type { Message } from "@ag-ui/client";
import { z } from "zod";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";
import type { InspectorPanelProps } from "../types";

const capabilitiesResponseSchema = z.object({
  runtime: z.object({
    status: z.enum(["ready", "not_ready"]),
    detail: z.string(),
  }),
  capabilities: z.array(
    z.object({
      kind: z.enum(["tool", "skill", "subagent"]),
      name: z.string(),
      description: z.string(),
      source: z.string(),
      registered: z.boolean(),
      available: z.boolean(),
      availability_detail: z.string(),
    }),
  ),
});

type CapabilitiesResponse = z.infer<typeof capabilitiesResponseSchema>;

function getLatestTurnToolCallCounts(messages: Message[]): Map<string, number> {
  let latestUserMessageIndex = -1;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === "user") {
      latestUserMessageIndex = index;
      break;
    }
  }

  const counts = new Map<string, number>();
  for (const message of messages.slice(latestUserMessageIndex + 1)) {
    if (message.role !== "assistant") continue;
    for (const call of message.toolCalls ?? []) {
      const name = call.function.name;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  return counts;
}

export function CapabilitiesPanel({ messages }: InspectorPanelProps) {
  const [result, setResult] = useState<CapabilitiesResponse>();
  const [error, setError] = useState<string>();
  const [search, setSearch] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadCapabilities() {
      try {
        const body = await fetchJsonResponse<unknown>(
          "/api/inspector/capabilities",
          { cache: "no-store", signal: controller.signal },
          "The Agent API catalog is unavailable.",
        );

        const parsed = capabilitiesResponseSchema.safeParse(body);
        if (!parsed.success) {
          throw new Error("Agent API returned an invalid capability inventory.");
        }

        setResult(parsed.data);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load the Agent API catalog.",
          );
        }
      }
    }

    void loadCapabilities();
    return () => controller.abort();
  }, []);

  if (error) {
    return (
      <p role="alert" className="text-sm text-amber-800">
        {error}
      </p>
    );
  }

  if (!result) {
    return (
      <p role="status" className="text-sm text-slate-500">
        Loading the agent catalog…
      </p>
    );
  }

  const normalizedSearch = search.trim().toLocaleLowerCase();
  const toolCallCounts = getLatestTurnToolCallCounts(messages);
  const filteredCapabilities = result.capabilities.filter((capability) =>
    [capability.kind, capability.name, capability.description, capability.source]
      .join(" ")
      .toLocaleLowerCase()
      .includes(normalizedSearch),
  );

  return (
    <div className="space-y-4">
      <section
        aria-label="Agent runtime availability"
        className={`rounded-lg border p-3 ${
          result.runtime.status === "ready"
            ? "border-emerald-200 bg-emerald-50"
            : "border-amber-200 bg-amber-50"
        }`}
      >
        <h4 className="text-sm font-medium text-slate-900">Agent API runtime</h4>
        <p className="mt-1 text-xs leading-5 text-slate-700">
          {result.runtime.status === "ready" ? "Ready" : "Not ready"}:{" "}
          {result.runtime.detail}
        </p>
      </section>

      <label className="block text-sm font-medium text-slate-700">
        Search the catalog
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Name, type, description, or source"
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 shadow-sm outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        />
      </label>

      {result.capabilities.length === 0 && (
        <p className="text-sm text-slate-500">No catalog entries are registered.</p>
      )}
      {result.capabilities.length > 0 && filteredCapabilities.length === 0 && (
        <p className="text-sm text-slate-500">No catalog entries match that search.</p>
      )}
      {filteredCapabilities.length > 0 && (
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
          {filteredCapabilities.map((capability) => (
            <li key={`${capability.kind}:${capability.name}`} className="space-y-2 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium uppercase tracking-wide text-slate-700">
                  {capability.kind}
                </span>
                <h4 className="font-mono text-sm font-medium text-slate-900">
                  {capability.name}
                </h4>
                <span className="ml-auto text-xs text-slate-600">
                  {capability.registered ? "Registered" : "Not registered"}
                  {" · "}
                  {capability.available ? "Available" : "Unavailable"}
                  {capability.kind === "tool" &&
                    ` · ${toolCallCounts.get(capability.name) ? `Called ${toolCallCounts.get(capability.name)}× this turn` : "Not called this turn"}`}
                </span>
              </div>
              <p className="text-sm text-slate-600">{capability.description}</p>
              <p className="text-xs leading-5 text-slate-500">
                Source: <code>{capability.source}</code>
              </p>
              {!capability.available && result.runtime.status === "ready" ? (
                <p className="text-xs text-amber-800">
                  {capability.availability_detail}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
