import {
  A2UIReplayGuidance,
  A2UIReplayProbe,
} from "@/components/probes/A2UIReplayProbe";
import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";

export const instant = false;

export default function A2UIReplayProbePage() {
  return (
    <ProbeWorkspace
      probeId="a2ui-run-replay"
      serviceDependencies={["agent-api"]}
      guidance={<A2UIReplayGuidance />}
    >
      <A2UIReplayProbe />
    </ProbeWorkspace>
  );
}
