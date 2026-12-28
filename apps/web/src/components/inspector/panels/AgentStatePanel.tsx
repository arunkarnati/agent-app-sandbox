import dynamic from "next/dynamic";
import type { InspectorPanelProps } from "../types";
import { JsonPreview } from "@/components/shared/JsonPreview";

// CopilotKit can update readiness before hydration, so keep this status out of server HTML.
const AgentReadinessStatus = dynamic(() => import("./AgentReadinessStatus"), {
  ssr: false,
  loading: () => <span>Checking</span>,
});

export function AgentStatePanel({
  agentId,
  isReady,
  isRunning,
  messages,
  state,
}: InspectorPanelProps) {
  return (
    <div className="space-y-4">
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-slate-500">Agent ID</dt>
          <dd className="font-medium text-slate-900">{agentId ?? "App default"}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Agent readiness</dt>
          <dd className="font-medium text-slate-900">
            <AgentReadinessStatus isReady={isReady} />
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Run status</dt>
          <dd className="font-medium text-slate-900">
            {isRunning ? "Running" : "Idle"} · {messages.length} messages
          </dd>
        </div>
      </dl>
      <div>
        <h3 className="mb-2 text-sm font-medium text-slate-700">Shared state</h3>
        <JsonPreview value={state} />
      </div>
    </div>
  );
}
