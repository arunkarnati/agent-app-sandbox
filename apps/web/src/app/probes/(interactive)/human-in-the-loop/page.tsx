import { HumanInTheLoopProbe } from "@/components/probes/HumanInTheLoopProbe";
import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";

export const instant = false;

export default function HumanInTheLoopProbePage() {
  return (
    <ProbeWorkspace probeId="human-in-the-loop" serviceDependencies={["agent-api"]}>
      <HumanInTheLoopProbe />
    </ProbeWorkspace>
  );
}
