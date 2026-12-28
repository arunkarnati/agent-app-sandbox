import type { Dispatch, SetStateAction } from "react";
import type { ServiceRunEvent } from "@/components/integrations/ServiceRunInspector";

export interface AgentRuntimeEvent {
  event_type?: string;
  delta?: string;
  final_output?: string;
  error?: string;
  status?: string;
  timestamp?: string;
  message?: string;
  text?: string;
  result_preview?: string;
  tool_name?: string;
  agent_name?: string;
  selected_skill_id?: string;
  response?: string;
}

export interface AgentRuntimeActivity {
  status: string;
  error: string;
  output: string;
  events: ServiceRunEvent[];
  runResponse: AgentRuntimeEvent | undefined;
}

export type SetAgentRuntimeActivity = Dispatch<SetStateAction<AgentRuntimeActivity>>;

export function createAgentRuntimeActivity(
  status: string,
  error = "",
): AgentRuntimeActivity {
  return {
    status,
    error,
    output: "",
    events: [],
    runResponse: undefined,
  };
}
