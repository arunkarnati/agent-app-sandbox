import { A2UIChatGuidance, A2UIChatProbe } from "@/components/probes/A2UIChatProbe";
import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";

export const instant = false;

export default function A2UICustomCatalogProbePage() {
  return (
    <ProbeWorkspace
      probeId="a2ui-custom-catalog"
      serviceDependencies={["agent-api"]}
      guidance={<A2UIChatGuidance />}
    >
      <A2UIChatProbe customCatalog />
    </ProbeWorkspace>
  );
}
