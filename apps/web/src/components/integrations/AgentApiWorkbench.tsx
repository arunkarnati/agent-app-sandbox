"use client";

import { useState, useSyncExternalStore } from "react";
import { ServiceDependencyControls } from "@/components/services/ServiceDependencyControls";
import { AgentApiDiagnosticsPanel } from "@/components/integrations/AgentApiDiagnosticsPanel";
import { AgentApiSyntheticRun } from "@/components/integrations/AgentApiSyntheticRun";
import { AgentApiDeveloperTools } from "@/components/integrations/AgentApiDeveloperTools";
import { ProbeTabs } from "@/components/shared/ProbeTabs";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";
import type { AgentApiDiagnostics } from "@/lib/integrations/agentApi/contracts";

function subscribeToWorkbenchHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function getWorkbenchTabFromHash() {
  return window.location.hash === "#a2ui-tools" ? "a2ui-tools" : "service-checks";
}

export function AgentApiWorkbench({
  initialDiagnostics,
  initialDiagnosticsError = "",
}: {
  initialDiagnostics?: AgentApiDiagnostics;
  initialDiagnosticsError?: string;
}) {
  const [diagnostics, setDiagnostics] = useState(initialDiagnostics);
  const [diagnosticsError, setDiagnosticsError] = useState(initialDiagnosticsError);
  const [isChecking, setIsChecking] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const initialTabId = useSyncExternalStore(
    subscribeToWorkbenchHash,
    getWorkbenchTabFromHash,
    () => "service-checks",
  );
  const isModelReady = diagnostics?.checks.some(
    (check) => check.id === "readiness" && check.status === "healthy",
  );

  async function refreshDiagnostics(): Promise<void> {
    setIsChecking(true);
    setDiagnosticsError("");

    try {
      setDiagnostics(
        await fetchJsonResponse<AgentApiDiagnostics>(
          "/api/integrations/agent-api",
          { cache: "no-store" },
          "Could not inspect the configured Agent API.",
        ),
      );
    } catch (cause) {
      setDiagnosticsError(
        cause instanceof Error
          ? cause.message
          : "Could not inspect the configured Agent API.",
      );
    } finally {
      setIsChecking(false);
    }
  }

  return (
    <section className="mt-8 grid gap-6">
      <ServiceDependencyControls
        dependencies={[
          {
            serviceId: "agent-api",
            onRecovered: () => void refreshDiagnostics(),
          },
        ]}
      />
      <ProbeTabs
        key={initialTabId}
        idPrefix="agent-api-workbench"
        label="Agent API workbench"
        defaultTabId={initialTabId}
        tabs={[
          {
            id: "service-checks",
            label: "Service checks",
            content: (
              <div className="grid gap-6">
                <AgentApiDiagnosticsPanel
                  diagnostics={diagnostics}
                  error={diagnosticsError}
                  isChecking={isChecking}
                  isRunning={isRunning}
                  onRefresh={() => void refreshDiagnostics()}
                />
                <AgentApiSyntheticRun
                  isModelReady={Boolean(isModelReady)}
                  isChecking={isChecking}
                  onRunActiveChange={setIsRunning}
                />
              </div>
            ),
          },
          {
            id: "a2ui-tools",
            label: "A2UI tools",
            content: (
              <section
                aria-labelledby="agent-api-a2ui-tools-title"
                className="space-y-4"
              >
                <header>
                  <h2 id="agent-api-a2ui-tools-title" className="text-lg font-semibold">
                    A2UI developer tools
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    Compile synthetic Express locally, or use the Agent API to validate
                    and decompile A2UI snapshots.
                  </p>
                </header>
                <AgentApiDeveloperTools />
              </section>
            ),
          },
        ]}
      />
    </section>
  );
}
