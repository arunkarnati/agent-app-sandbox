import { A2UIExpressUpdateAdapterProbe } from "@/components/probes/A2UIExpressUpdateAdapterProbe";
import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";

export const instant = false;

export default function A2UIExpressUpdateAdapterProbePage() {
  return (
    <ProbeWorkspace
      probeId="a2ui-express-update-adapter"
      serviceDependencies={["agent-api"]}
    >
      <A2UIExpressUpdateAdapterProbe />
    </ProbeWorkspace>
  );
}
