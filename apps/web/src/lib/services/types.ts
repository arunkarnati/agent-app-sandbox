import type { HealthCheck } from "@/lib/services/healthCheck";

export type ServiceState = {
  state: "starting" | "running" | "stopping" | "stopped" | "error" | "external";
  managed: boolean;
  reachable: boolean;
  checks: HealthCheck[];
  pid?: number;
  logs: string[];
  error?: string;
  exitCode?: number | null;
};

export type ToolInventoryData = {
  tools: { name: string; description: string }[];
  error?: string;
};

export type ServiceSnapshot = {
  services: Record<string, ServiceState>;
  agentTools: ToolInventoryData;
  mcpTools: ToolInventoryData;
  checkedAt: string;
};
