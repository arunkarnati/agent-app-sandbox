import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";
import { McpAppsGuidance, McpAppsProbe } from "@/components/probes/McpAppsProbe";

export const instant = false;

export default function McpAppsProbePage() {
  return (
    <ProbeWorkspace
      probeId="mcp-apps"
      serviceDependencies={["agent-api", "agent-tools-mcp"]}
      guidance={<McpAppsGuidance />}
    >
      <McpAppsProbe />
    </ProbeWorkspace>
  );
}
