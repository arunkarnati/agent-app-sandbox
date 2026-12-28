"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ReactNode } from "react";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";
import type { JaegerTraceSummary } from "@/lib/integrations/traces/contracts";

type TraceSearchResponse = { traces?: JaegerTraceSummary[]; error?: string };
type TraceWalkthroughSpan = {
  spanId: string;
  parentSpanId: string;
  serviceName: string;
  name: string;
};
type TraceDetailsResponse = { spans?: TraceWalkthroughSpan[]; error?: string };
type WalkthroughState =
  | { status: "waiting" }
  | {
      status: "ready";
      runStartedAt: number;
      trace: JaegerTraceSummary;
      spans: TraceWalkthroughSpan[];
    }
  | { status: "unavailable"; runStartedAt: number; message: string };

const MCP_SERVICE = "agent-stack-sandbox-agent-tools-mcp";
const AGENT_API_SERVICE = "agent-stack-sandbox-agent-api";
const TRACE_RETRIES = 5;
const TRACE_RETRY_DELAY_MS = 600;

async function fetchJson<T extends { error?: string }>(url: string): Promise<T> {
  return fetchJsonResponse<T>(
    url,
    { cache: "no-store" },
    "Could not load the MCP run trace.",
  );
}

function delay(milliseconds: number) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

export function McpRunAgentTraceWalkthrough({
  runStartedAt,
}: {
  runStartedAt?: number;
}) {
  const [state, setState] = useState<WalkthroughState>({ status: "waiting" });

  useEffect(() => {
    if (runStartedAt === undefined) return;

    const expectedRunStartedAt = runStartedAt;
    let isActive = true;

    async function loadTrace() {
      try {
        for (let attempt = 0; attempt < TRACE_RETRIES; attempt++) {
          const search = await fetchJson<TraceSearchResponse>(
            `/api/integrations/traces/search?service=${encodeURIComponent(MCP_SERVICE)}&lookback=15`,
          );
          const trace = search.traces?.find(
            (candidate) =>
              candidate.workflow?.id === "mcp-run-agent" &&
              Date.parse(candidate.startTime) >= expectedRunStartedAt - 3_000,
          );

          if (trace) {
            const details = await fetchJson<TraceDetailsResponse>(
              `/api/probes/mcp-tools/trace/${encodeURIComponent(trace.traceId)}`,
            );
            if (isActive) {
              setState({
                status: "ready",
                runStartedAt: expectedRunStartedAt,
                trace,
                spans: details.spans ?? [],
              });
            }
            return;
          }

          if (attempt < TRACE_RETRIES - 1) await delay(TRACE_RETRY_DELAY_MS);
        }

        if (isActive) {
          setState({
            status: "unavailable",
            runStartedAt: expectedRunStartedAt,
            message:
              "No new MCP run_agent trace appeared. Check that Jaeger is running and OBSERVABILITY_ENABLED=true in both the MCP and Agent API services, then restart them and run again.",
          });
        }
      } catch (error) {
        if (isActive) {
          setState({
            status: "unavailable",
            runStartedAt: expectedRunStartedAt,
            message:
              error instanceof Error
                ? error.message
                : "Could not load the MCP run_agent trace.",
          });
        }
      }
    }

    void loadTrace();
    return () => {
      isActive = false;
    };
  }, [runStartedAt]);

  const activeState =
    state.status !== "waiting" && state.runStartedAt === runStartedAt
      ? state
      : undefined;
  const trace = activeState?.status === "ready" ? activeState.trace : undefined;
  const spans = activeState?.status === "ready" ? activeState.spans : [];
  const mcpToolSpan = spans.find(
    (span) => span.serviceName === MCP_SERVICE && span.name === "mcp.tool.run_agent",
  );
  const agentApiRequest = mcpToolSpan
    ? spans.find(
        (span) =>
          span.serviceName === AGENT_API_SERVICE &&
          span.parentSpanId === mcpToolSpan.spanId,
      )
    : undefined;
  const agentRunSpan = agentApiRequest
    ? spans.find(
        (span) =>
          span.serviceName === AGENT_API_SERVICE &&
          span.parentSpanId === agentApiRequest.spanId,
      )
    : undefined;
  let walkthroughContent: ReactNode;
  if (runStartedAt === undefined) {
    walkthroughContent = (
      <p className="mt-4 text-sm text-slate-600">
        Call <code>run_agent</code> to capture this flow. Jaeger and tracing must be
        enabled in both services.
      </p>
    );
  } else if (activeState?.status === "unavailable") {
    walkthroughContent = (
      <p
        className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
        role="status"
      >
        {activeState.message}
      </p>
    );
  } else if (activeState?.status === "ready") {
    walkthroughContent = (
      <div className="mt-4 space-y-3">
        <p className="break-all font-mono text-xs text-slate-600">
          Shared trace ID: {trace?.traceId}
        </p>
        <ol className="space-y-2">
          <TraceStep
            number="1"
            title="MCP tool span"
            span={mcpToolSpan}
            description="The MCP server records the run_agent tool invocation."
          />
          <TraceStep
            number="2"
            title="Agent API request"
            span={agentApiRequest}
            description="This request names the MCP tool span as its parent, proving trace context crossed the service boundary."
          />
          <TraceStep
            number="3"
            title="Agent run"
            span={agentRunSpan}
            description="The API continues the same trace into agent execution. Expand the trace in Jaeger for model and tool child spans."
          />
        </ol>
        {(!mcpToolSpan || !agentApiRequest) && (
          <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            Jaeger returned the trace, but the expected parent/child span link was
            missing. Confirm tracing is enabled in both services and restart them.
          </p>
        )}
        <p className="text-xs leading-5 text-slate-600">
          The browser-to-MCP request is outside this trace. The visible W3C context link
          begins at the MCP server’s tool span and continues into the Agent API.
        </p>
        <Link
          href="/integrations/traces"
          className="inline-block text-sm font-medium text-indigo-700 underline underline-offset-2"
        >
          Open Jaeger workbench
        </Link>
      </div>
    );
  } else {
    walkthroughContent = (
      <p className="mt-4 text-sm text-slate-600" role="status">
        Looking for the new trace in Jaeger…
      </p>
    );
  }

  return (
    <section
      aria-labelledby="mcp-run-agent-trace-heading"
      className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-5"
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
        End-to-end trace walkthrough
      </p>
      <h2
        id="mcp-run-agent-trace-heading"
        className="mt-1 text-lg font-semibold text-slate-950"
      >
        How MCP connects to the Agent API
      </h2>
      <p className="mt-2 text-sm leading-6 text-slate-700">
        The MCP server starts a <code>mcp.tool.run_agent</code> span and injects its W3C{" "}
        <code>traceparent</code> into the Agent API request. The API continues that same
        trace as a child span.
      </p>

      {walkthroughContent}
    </section>
  );
}

function TraceStep({
  number,
  title,
  span,
  description,
}: {
  number: string;
  title: string;
  span?: TraceWalkthroughSpan;
  description: string;
}) {
  return (
    <li className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-start gap-3">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-800">
          {number}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <p className="mt-1 text-xs leading-5 text-slate-600">{description}</p>
          {span ? (
            <p className="mt-2 break-all font-mono text-[10px] text-slate-500">
              {span.serviceName} · {span.name} · span {span.spanId} · parent{" "}
              {span.parentSpanId || "none"}
            </p>
          ) : (
            <p className="mt-2 text-xs font-medium text-amber-700">
              Expected span was not found in this trace.
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
