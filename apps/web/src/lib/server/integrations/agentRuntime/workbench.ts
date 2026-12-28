import "server-only";

import { IntegrationAdapterError } from "@/lib/server/integrations/connectionConfig";
import type {
  AgentRuntimeAdapter,
  AgentRuntimeCapabilityState,
  AgentRuntimePromptResponseInput,
  AgentRuntimeRunInput,
} from "@/lib/server/integrations/agentRuntime/contracts";
import { readIntegrationSettings } from "@/lib/server/integrations/integrationMap";
import * as runtimeA from "@/lib/server/integrations/agentRuntime/providers/runtime-a/adapter";
import { getAgentRuntimeBaseUrl as getRuntimeABaseUrl } from "@/lib/server/integrations/agentRuntime/providers/runtime-a/transport";

const providers: Record<string, AgentRuntimeAdapter> = {
  "runtime-a": {
    getBaseUrl: getRuntimeABaseUrl,
    skills: { discover: runtimeA.discoverConfiguredSkills },
    skillRuns: { start: runtimeA.startConfiguredSkillRun },
    events: { stream: runtimeA.streamConfiguredRunEvents },
    sessions: { findExisting: runtimeA.findExistingWorkbenchSession },
  },
};

export interface ConfiguredAgentRuntime {
  displayName: string;
  providerKey: string;
  adapter: AgentRuntimeAdapter;
}

export async function getConfiguredAgentRuntime(): Promise<ConfiguredAgentRuntime> {
  const settings = await readIntegrationSettings("agent-runtime", {
    displayName: "Agent runtime",
    providerKey: "runtime-a",
  });
  const adapter = providers[settings.providerKey];
  if (!adapter) {
    throw new IntegrationAdapterError(
      "The configured agent runtime provider is not available in this workbench.",
      503,
    );
  }

  return { ...settings, adapter };
}

export async function getAgentRuntimeBaseUrl(): Promise<URL> {
  const { adapter } = await getConfiguredAgentRuntime();
  return adapter.getBaseUrl();
}

export async function getAgentRuntimeCapabilities(): Promise<AgentRuntimeCapabilityState> {
  const { adapter } = await getConfiguredAgentRuntime();
  return {
    promptResponse: Boolean(adapter.promptResponse),
    skills: Boolean(adapter.skills),
    skillRuns: Boolean(adapter.skillRuns),
    events: Boolean(adapter.events),
    sessionLookup: Boolean(adapter.sessions),
  };
}

export async function findConfiguredAgentRuntimeSession(): Promise<string | undefined> {
  const { adapter } = await getConfiguredAgentRuntime();
  if (!adapter.sessions) {
    return undefined;
  }

  return adapter.sessions.findExisting();
}

export async function discoverConfiguredSkills() {
  const { adapter } = await getConfiguredAgentRuntime();
  if (!adapter.skills) {
    return { defaultSkillId: "", skills: [] };
  }

  return adapter.skills.discover();
}

export async function submitPromptResponse(input: AgentRuntimePromptResponseInput) {
  const { adapter } = await getConfiguredAgentRuntime();
  if (!adapter.promptResponse) {
    throw new IntegrationAdapterError(
      "The configured agent runtime does not support prompt responses.",
      501,
    );
  }

  return adapter.promptResponse.submit(input);
}

export async function startConfiguredSkillRun(input: AgentRuntimeRunInput) {
  const { adapter } = await getConfiguredAgentRuntime();
  if (!adapter.skillRuns) {
    throw new IntegrationAdapterError(
      "The configured agent runtime does not support starting runs.",
      501,
    );
  }

  return adapter.skillRuns.start(input);
}

export async function streamConfiguredRunEvents(runId: string): Promise<Response> {
  const { adapter } = await getConfiguredAgentRuntime();
  if (!adapter.events) {
    throw new IntegrationAdapterError(
      "The configured agent runtime does not support run event streaming.",
      501,
    );
  }

  return adapter.events.stream(runId);
}
