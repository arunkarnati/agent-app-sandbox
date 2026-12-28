import "server-only";
import { AgentApiWorkbench } from "@/components/integrations/AgentApiWorkbench";
import type { AgentApiDiagnostics } from "@/lib/integrations/agentApi/contracts";
import { getAgentApiDiagnostics } from "@/lib/server/integrations/agentApi/adapter";

export async function AgentApiWorkbenchPage() {
  let diagnostics: AgentApiDiagnostics | undefined;
  let diagnosticsError = "";

  try {
    diagnostics = await getAgentApiDiagnostics();
  } catch (error) {
    diagnosticsError =
      error instanceof Error
        ? error.message
        : "Could not inspect the configured Agent API.";
  }

  return (
    <AgentApiWorkbench
      initialDiagnostics={diagnostics}
      initialDiagnosticsError={diagnosticsError}
    />
  );
}
