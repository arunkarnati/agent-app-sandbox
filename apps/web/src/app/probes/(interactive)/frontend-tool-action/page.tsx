import { BrowserToolProbe } from "@/components/probes/BrowserToolProbe";
import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";

export const instant = false;

export default function BrowserToolProbePage() {
  return (
    <ProbeWorkspace probeId="frontend-tool-action" serviceDependencies={["agent-api"]}>
      <BrowserToolProbe />
    </ProbeWorkspace>
  );
}
