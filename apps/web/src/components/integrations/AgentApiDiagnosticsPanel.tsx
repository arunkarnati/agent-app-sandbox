import { WorkbenchCapability } from "@/components/integrations/WorkbenchCapability";
import type { AgentApiDiagnostics } from "@/lib/integrations/agentApi/contracts";

interface AgentApiDiagnosticsPanelProps {
  diagnostics?: AgentApiDiagnostics;
  error: string;
  isChecking: boolean;
  isRunning: boolean;
  onRefresh: () => void;
}

export function AgentApiDiagnosticsPanel({
  diagnostics,
  error,
  isChecking,
  isRunning,
  onRefresh,
}: AgentApiDiagnosticsPanelProps) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Local backend connector
          </p>
          <h2 className="mt-2 text-2xl font-semibold">Agent API workbench</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
            Inspect health, readiness, and registered capabilities separately from model
            execution.
          </p>
        </div>
        <p className="rounded-lg bg-slate-100 px-3 py-2 font-mono text-sm text-slate-700">
          {diagnostics?.baseUrl ?? "AGENT_URL is not configured"}
        </p>
      </div>

      <section
        className="mt-6 border-t border-slate-200 pt-5"
        aria-labelledby="agent-api-diagnostics-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 id="agent-api-diagnostics-heading" className="text-lg font-semibold">
              Diagnostics
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              These checks do not call Gemini or start an agent run.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isChecking || isRunning}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isChecking ? "Checking…" : "Refresh diagnostics"}
          </button>
        </div>

        {error ? (
          <p
            className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-900"
            role="alert"
          >
            {error}
          </p>
        ) : null}

        {diagnostics ? (
          <>
            <WorkbenchCapability
              id="health-checks"
              props={{ label: "Agent API diagnostics", checks: diagnostics.checks }}
            />

            <div className="mt-5">
              <WorkbenchCapability
                id="capability-inventory"
                props={{ capabilities: diagnostics.capabilities }}
              />
            </div>
          </>
        ) : null}
      </section>
    </article>
  );
}
