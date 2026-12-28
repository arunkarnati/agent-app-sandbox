import "server-only";
import { AgentRuntimeWorkbench } from "@/components/integrations/AgentRuntimeWorkbench";
import type { AgentRuntimeCapabilityState } from "@/lib/server/integrations/agentRuntime/contracts";
import {
  findConfiguredAgentRuntimeSession,
  getAgentRuntimeBaseUrl,
  getAgentRuntimeCapabilities,
} from "@/lib/server/integrations/agentRuntime/workbench";

export async function AgentRuntimeWorkbenchPage() {
  const emptyCapabilities: AgentRuntimeCapabilityState = {
    promptResponse: false,
    skills: false,
    skillRuns: false,
    events: false,
    sessionLookup: false,
  };

  let runtimeBaseUrl: string | undefined;
  let initialCapabilities = emptyCapabilities;
  let initialSessionId: string | undefined;
  let initialSessionError: string | undefined;
  try {
    runtimeBaseUrl = (await getAgentRuntimeBaseUrl()).origin;
  } catch {
    runtimeBaseUrl = undefined;
  }
  try {
    initialCapabilities = await getAgentRuntimeCapabilities();
  } catch {
    initialCapabilities = emptyCapabilities;
  }
  if (initialCapabilities.sessionLookup) {
    try {
      initialSessionId = await findConfiguredAgentRuntimeSession();
    } catch (error) {
      initialSessionError =
        error instanceof Error
          ? error.message
          : "Could not find the existing DEV session.";
    }
  }

  return (
    <AgentRuntimeWorkbench
      initialCapabilities={initialCapabilities}
      initialSessionError={initialSessionError}
      initialSessionId={initialSessionId}
      runtimeBaseUrl={runtimeBaseUrl}
    />
  );
}
