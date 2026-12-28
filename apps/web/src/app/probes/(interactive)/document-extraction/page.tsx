import {
  DocumentExtractionGuidance,
  DocumentExtractionProbe,
} from "@/components/probes/DocumentExtractionProbe";
import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";

export const instant = false;

export default function DocumentExtractionProbePage() {
  return (
    <ProbeWorkspace
      probeId="document-extraction"
      serviceDependencies={["agent-api"]}
      guidance={<DocumentExtractionGuidance />}
    >
      <DocumentExtractionProbe />
    </ProbeWorkspace>
  );
}
