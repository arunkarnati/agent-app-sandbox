import {
  SubagentListingBriefGuidance,
  SubagentListingBriefProbe,
} from "@/components/probes/SubagentListingBriefProbe";
import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";

export const instant = false;

export default function SubagentListingBriefPage() {
  return (
    <ProbeWorkspace
      probeId="subagent-listing-brief"
      serviceDependencies={["agent-api"]}
      guidance={<SubagentListingBriefGuidance />}
    >
      <SubagentListingBriefProbe />
    </ProbeWorkspace>
  );
}
