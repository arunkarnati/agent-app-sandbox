import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";
import { McpToolsProbe } from "@/components/probes/McpToolsProbe";

export const instant = false;

export default function McpToolsProbePage() {
  return (
    <ProbeWorkspace probeId="mcp-tools" serviceDependencies={["agent-tools-mcp"]}>
      <McpToolsProbe />
    </ProbeWorkspace>
  );
}
