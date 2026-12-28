import type { Message } from "@ag-ui/client";
import { z } from "zod";
import type { InspectorPanelProps } from "../types";

const subagentTraceSchema = z.object({
  flow_id: z.string(),
  parent_agent: z.string(),
  parent_tool: z.string(),
  child_agent: z.string(),
  steps: z.array(
    z.object({
      id: z.string(),
      agent: z.string(),
      action: z.string(),
      depth: z.number().int().nonnegative(),
      status: z.enum(["pending", "running", "completed", "failed"]),
      detail: z.string(),
    }),
  ),
  result: z
    .object({
      record_id: z.string(),
      title: z.string(),
      factual_summary: z.string(),
      synthetic: z.boolean(),
    })
    .nullable(),
});

type SubagentTrace = z.infer<typeof subagentTraceSchema>;

function getLatestTurnTrace(messages: Message[]): SubagentTrace | undefined {
  let latestUserMessageIndex = -1;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === "user") {
      latestUserMessageIndex = index;
      break;
    }
  }

  for (const message of messages.slice(latestUserMessageIndex + 1).reverse()) {
    if (message.role !== "activity" || message.activityType !== "subagent-trace") {
      continue;
    }

    const parsed = subagentTraceSchema.safeParse(message.content);
    if (parsed.success) return parsed.data;
  }
}

const depthClasses = ["pl-0", "pl-4", "pl-8"];
const statusClasses = {
  pending: "bg-slate-100 text-slate-600",
  running: "bg-indigo-100 text-indigo-800",
  completed: "bg-emerald-100 text-emerald-800",
  failed: "bg-rose-100 text-rose-800",
} as const;

export function AgentFlowPanel({ messages }: InspectorPanelProps) {
  const trace = getLatestTurnTrace(messages);

  if (!trace) {
    return (
      <p className="text-sm text-slate-500">
        Run the listing research subagent prompt to inspect its parent and child steps.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-indigo-200 bg-indigo-50 p-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-indigo-900">
          Parent delegation
        </h4>
        <p className="mt-1 font-mono text-sm text-indigo-950">
          {trace.parent_agent} → {trace.parent_tool} → {trace.child_agent}
        </p>
      </section>

      <ol className="space-y-3">
        {trace.steps.map((step) => (
          <li
            key={step.id}
            className={`${depthClasses[Math.min(step.depth, depthClasses.length - 1)]} border-l-2 border-slate-200 pl-3`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-xs font-medium text-slate-900">
                  {step.agent}
                </p>
                <p className="mt-1 text-sm text-slate-800">{step.action}</p>
              </div>
              <span
                className={`rounded-full px-2 py-1 text-xs font-medium ${statusClasses[step.status]}`}
              >
                {step.status}
              </span>
            </div>
            <p className="mt-1 text-xs leading-5 text-slate-600">{step.detail}</p>
          </li>
        ))}
      </ol>

      {trace.result && (
        <section className="rounded-lg border border-slate-200 p-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Child result
          </h4>
          <p className="mt-2 text-sm font-medium text-slate-900">
            {trace.result.title} · {trace.result.record_id}
          </p>
          <p className="mt-1 text-sm leading-5 text-slate-700">
            {trace.result.factual_summary}
          </p>
          {trace.result.synthetic ? (
            <p className="mt-2 text-xs font-medium text-indigo-700">Synthetic data</p>
          ) : null}
        </section>
      )}
    </div>
  );
}
