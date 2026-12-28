import {
  AgentEvaluationLab,
  AgentEvaluationLabGuidance,
} from "@/components/probes/AgentEvaluationLab";
import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";

export const instant = false;

export default function AgentEvaluationLabPage() {
  return (
    <ProbeWorkspace
      probeId="agent-evaluation-lab"
      serviceDependencies={["agent-api"]}
      guidance={<AgentEvaluationLabGuidance />}
    >
      <AgentEvaluationLab />
    </ProbeWorkspace>
  );
}
