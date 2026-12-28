import { AgUiRuntimeBoundaryProbe } from "@/components/probes/AgUiRuntimeBoundaryProbe";
import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";
import { RUNTIME_BOUNDARY_PROBE_ID } from "@/lib/probes/runtimeBoundaryCapture";

export const instant = false;

export default function AgUiRuntimeBoundaryPage() {
  return (
    <ProbeWorkspace
      probeId={RUNTIME_BOUNDARY_PROBE_ID}
      serviceDependencies={["agent-api"]}
    >
      <AgUiRuntimeBoundaryProbe />
    </ProbeWorkspace>
  );
}
