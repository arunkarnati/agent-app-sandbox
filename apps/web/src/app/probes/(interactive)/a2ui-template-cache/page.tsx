import {
  A2UITemplateCacheGuidance,
  A2UITemplateCacheProbe,
} from "@/components/probes/A2UITemplateCacheProbe";
import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";

export const instant = false;

export default function A2UITemplateCachePage() {
  return (
    <ProbeWorkspace
      probeId="a2ui-template-cache"
      serviceDependencies={["agent-api"]}
      guidance={<A2UITemplateCacheGuidance />}
    >
      <A2UITemplateCacheProbe />
    </ProbeWorkspace>
  );
}
