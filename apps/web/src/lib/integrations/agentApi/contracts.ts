import type { CapabilitySummary } from "@/lib/integrations/capabilitySummary";
import type { HealthCheck } from "@/lib/services/healthCheck";

export interface AgentApiDiagnosticCheck extends HealthCheck {
  id: "health" | "readiness" | "capabilities";
}

export type AgentApiCapability = CapabilitySummary;

export interface AgentApiDiagnostics {
  baseUrl: string;
  checks: AgentApiDiagnosticCheck[];
  capabilities: AgentApiCapability[];
}

export const AGENT_API_SMOKE_PROMPT =
  "Use get_demo_catalog to list the available sample items. Keep the response concise and state that the data is synthetic.";
