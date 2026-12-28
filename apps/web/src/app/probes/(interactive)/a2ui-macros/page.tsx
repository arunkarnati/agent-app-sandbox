import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";
import { A2UIMacroProbe } from "@/components/probes/A2UIMacroProbe";

export const instant = false;

export default function A2UIMacrosPage() {
  return (
    <ProbeWorkspace probeId="a2ui-macros" serviceDependencies={["agent-api"]}>
      <A2UIMacroProbe />
    </ProbeWorkspace>
  );
}
