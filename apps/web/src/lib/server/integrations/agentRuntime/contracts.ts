export interface AgentRuntimeInputVariable {
  name: string;
  description: string;
  defaultValue: string | null;
  options: string[];
}

export interface DiscoveredAgentRuntimeSkill {
  skillId: string;
  label: string;
  availability: "available" | "missing" | "unsupported";
  inputVariables: AgentRuntimeInputVariable[];
}

export interface AgentRuntimeRunConfirmations {
  devTargetConfirmed: true;
  readOnlySkillConfirmed: true;
  artifactWritesDisabledConfirmed: true;
  skillId: string;
}

export interface AgentRuntimeRunInput {
  prompt: string;
  existingSessionId?: string;
  skillId: string;
  inputs: Record<string, string>;
  confirmations?: AgentRuntimeRunConfirmations;
}

export interface AgentRuntimePromptResponseInput {
  prompt: string;
}

export interface AgentRuntimePromptResponseResult {
  response: string;
}

/** Optional runtime features. Endpoint paths and wire schemas belong to providers. */
export interface AgentRuntimeAdapter {
  getBaseUrl: () => URL;
  promptResponse?: {
    submit(
      input: AgentRuntimePromptResponseInput,
    ): Promise<AgentRuntimePromptResponseResult>;
  };
  skills?: {
    discover(): Promise<{
      defaultSkillId: string;
      skills: DiscoveredAgentRuntimeSkill[];
    }>;
  };
  skillRuns?: {
    start(input: AgentRuntimeRunInput): Promise<{ sessionId: string; runId: string }>;
  };
  events?: {
    stream(runId: string): Promise<Response>;
  };
  sessions?: {
    findExisting(): Promise<string>;
  };
}

export type AgentRuntimeCapabilityState = {
  promptResponse: boolean;
  skills: boolean;
  skillRuns: boolean;
  events: boolean;
  sessionLookup: boolean;
};
