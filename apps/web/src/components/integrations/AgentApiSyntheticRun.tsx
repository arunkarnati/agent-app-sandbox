"use client";

import { useState } from "react";
import { readJsonResponse } from "@/lib/client/readJsonResponse";
import { WorkbenchCapability } from "@/components/integrations/WorkbenchCapability";
import { AGENT_API_SMOKE_PROMPT } from "@/lib/integrations/agentApi/contracts";
import { readServerSentEvents } from "@/lib/integrations/readServerSentEvents";
import type { ServiceRunEvent } from "@/components/integrations/ServiceRunInspector";

interface AgentApiEvent {
  type?: string;
  delta?: string;
  result?: unknown;
  error?: string;
  message?: string;
  [key: string]: unknown;
}

interface AgentApiSyntheticRunProps {
  isModelReady: boolean;
  isChecking: boolean;
  onRunActiveChange: (isRunning: boolean) => void;
}

export function AgentApiSyntheticRun({
  isModelReady,
  isChecking,
  onRunActiveChange,
}: AgentApiSyntheticRunProps) {
  const [isRunning, setIsRunning] = useState(false);
  const [runStatus, setRunStatus] = useState("No model run started.");
  const [runError, setRunError] = useState("");
  const [output, setOutput] = useState("");
  const [events, setEvents] = useState<ServiceRunEvent[]>([]);
  const [runResponse, setRunResponse] = useState<unknown>();

  async function startSmokeRun(): Promise<void> {
    setIsRunning(true);
    onRunActiveChange(true);
    setRunError("");
    setOutput("");
    setEvents([]);
    setRunResponse(undefined);
    setRunStatus("Starting the synthetic model run…");

    try {
      const response = await fetch("/api/integrations/agent-api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario: "synthetic-catalog" }),
      });

      if (!response.ok) {
        await readJsonResponse(
          response,
          "Could not start the synthetic Agent API run.",
        );
      }
      if (!response.body) throw new Error("The Agent API returned no event stream.");

      setRunStatus("Streaming AG-UI events…");
      let finalOutput = "";
      let failed = false;
      let runFinished = false;
      let catalogToolCallVerified = false;
      const catalogToolCallIds = new Set<string>();

      await readServerSentEvents(response.body, (data) => {
        try {
          const event = JSON.parse(data) as AgentApiEvent;

          if (
            event.type === "TEXT_MESSAGE_CONTENT" &&
            typeof event.delta === "string"
          ) {
            finalOutput += event.delta;
            setOutput(finalOutput);
          }

          if (event.type === "RUN_ERROR") {
            failed = true;
            if (typeof event.message === "string") {
              setRunError(event.message);
            }
          }

          if (event.type === "RUN_FINISHED") {
            runFinished = true;
          }

          if (
            event.type === "TOOL_CALL_START" &&
            event.toolCallName === "get_demo_catalog" &&
            typeof event.toolCallId === "string"
          ) {
            catalogToolCallIds.add(event.toolCallId);
          }

          if (
            event.type === "TOOL_CALL_RESULT" &&
            typeof event.toolCallId === "string" &&
            catalogToolCallIds.has(event.toolCallId)
          ) {
            catalogToolCallVerified = true;
          }

          if (event.type === "RUN_FINISHED" || event.type === "RUN_ERROR") {
            setRunResponse(event);
          }

          appendEvent({ name: event.type ?? "AG-UI event", payload: event });

          return event.type !== "RUN_FINISHED" && event.type !== "RUN_ERROR";
        } catch {
          appendEvent({ name: "Unparsed AG-UI event", payload: { raw: data } });
        }
      });

      if (failed) {
        setRunStatus("Synthetic run failed.");
      } else if (!runFinished) {
        setRunStatus("Run stream ended before RUN_FINISHED.");
      } else if (catalogToolCallVerified) {
        setRunStatus("Synthetic catalog tool verified.");
      } else {
        setRunStatus("Run finished without verifying the catalog tool.");
      }
    } catch (cause) {
      setRunStatus("Synthetic run stopped.");
      setRunError(
        cause instanceof Error
          ? cause.message
          : "Could not complete the synthetic Agent API run.",
      );
    } finally {
      setIsRunning(false);
      onRunActiveChange(false);
    }
  }

  function appendEvent(event: ServiceRunEvent): void {
    setEvents((current) => [...current, event].slice(-100));
  }

  return (
    <>
      <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Explicit model run
        </p>
        <h3 className="mt-2 text-lg font-semibold">Synthetic read-only verification</h3>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          This sends a model request to the configured Gemini provider. The server
          accepts only this fixed prompt, and its workbench agent exposes only
          <code className="mx-1 rounded bg-slate-100 px-1 py-0.5">
            get_demo_catalog
          </code>
          . The tool returns deterministic synthetic items and performs no writes.
        </p>
        <pre className="mt-4 overflow-auto rounded-lg bg-slate-50 p-4 text-sm leading-6 text-slate-700">
          {AGENT_API_SMOKE_PROMPT}
        </pre>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => void startSmokeRun()}
            disabled={!isModelReady || isRunning || isChecking}
            className="rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-800 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isRunning ? "Running…" : "Run synthetic verification"}
          </button>
          <p className="text-sm text-slate-600" role="status" aria-live="polite">
            {runStatus}
          </p>
        </div>
        {!isModelReady ? (
          <p className="mt-3 text-sm text-slate-600">
            Refresh diagnostics and confirm model readiness before running.
          </p>
        ) : null}
        {runError ? (
          <p
            className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-900"
            role="alert"
          >
            {runError}
          </p>
        ) : null}
      </article>

      <WorkbenchCapability id="run-inspector" props={{ events, runResponse, output }} />
    </>
  );
}
