import {
  A2UIExpressPageBuilderGuidance,
  A2UIExpressPageBuilderProbe,
} from "@/components/probes/A2UIExpressPageBuilderProbe";
import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";

export const instant = false;

export default function A2UIExpressPageBuilderProbePage() {
  return (
    <ProbeWorkspace
      probeId="a2ui-express-page-builder"
      serviceDependencies={["agent-api"]}
      guidance={<A2UIExpressPageBuilderGuidance />}
    >
      <A2UIExpressPageBuilderProbe />
    </ProbeWorkspace>
  );
}
