import {
  DirectAgUiBackendBackendGuidance,
  DirectAgUiBackendProbe,
} from "@/components/probes/DirectAgUiBackendProbe";
import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";

export const instant = false;

export default function DirectAgUiBackendBackendPage() {
  return (
    <ProbeWorkspace
      probeId="direct-ag-ui-backend"
      guidance={<DirectAgUiBackendBackendGuidance />}
    >
      <DirectAgUiBackendProbe />
    </ProbeWorkspace>
  );
}
