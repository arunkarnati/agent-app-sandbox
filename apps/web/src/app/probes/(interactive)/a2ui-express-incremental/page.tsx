import {
  A2UIIncrementalExpressGuidance,
  A2UIIncrementalExpressProbe,
} from "@/components/probes/A2UIIncrementalExpressProbe";
import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";

export const instant = false;

export default function A2UIIncrementalExpressProbePage() {
  return (
    <ProbeWorkspace
      probeId="a2ui-express-incremental"
      serviceDependencies={["agent-api"]}
      guidance={<A2UIIncrementalExpressGuidance />}
    >
      <A2UIIncrementalExpressProbe />
    </ProbeWorkspace>
  );
}
