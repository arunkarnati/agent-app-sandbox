export const DIRECT_AG_UI_BACKEND_ID = "direct_ag_ui_backend";
export const RUNTIME_BOUNDARY_AGENT_ID = "ag_ui_runtime_boundary_demo_agent";

export const AGENT_IDS = [
  "demo_agent",
  "human_approval_demo_agent",
  "a2ui_catalog_demo_agent",
  "a2ui_express_update_adapter_probe_agent",
  "a2ui_express_incremental_probe_agent",
  "a2ui_express_page_builder_probe_agent",
  "a2ui_macro_probe_agent",
  "mcp_apps_demo_agent",
  RUNTIME_BOUNDARY_AGENT_ID,
  DIRECT_AG_UI_BACKEND_ID,
] as const;

export type AgentId = (typeof AGENT_IDS)[number];

export const DEFAULT_AGENT_ID: AgentId = AGENT_IDS[0];

export function getProbeSessionId(probeId: string): string {
  return probeId === "human-in-the-loop"
    ? "probe-human-in-the-loop-approval"
    : `probe-${probeId}`;
}

export function getRuntimeAgentIdForProbe(probeId: string): AgentId {
  if (probeId === "ag-ui-runtime-boundary") {
    return RUNTIME_BOUNDARY_AGENT_ID;
  }
  if (probeId === "human-in-the-loop") {
    return "human_approval_demo_agent";
  }
  if (probeId === "a2ui-custom-catalog") {
    return "a2ui_catalog_demo_agent";
  }
  if (probeId === "a2ui-express-update-adapter") {
    return "a2ui_express_update_adapter_probe_agent";
  }
  if (probeId === "a2ui-express-incremental") {
    return "a2ui_express_incremental_probe_agent";
  }
  if (probeId === "a2ui-express-page-builder") {
    return "a2ui_express_page_builder_probe_agent";
  }
  if (probeId === "a2ui-macros") {
    return "a2ui_macro_probe_agent";
  }
  if (probeId === "mcp-apps") {
    return "mcp_apps_demo_agent";
  }
  if (probeId === "direct-ag-ui-backend") {
    return "direct_ag_ui_backend";
  }

  return DEFAULT_AGENT_ID;
}
