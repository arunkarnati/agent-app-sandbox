import { AgentToolsWorkbenchProbe } from "@/components/probes/AgentToolsWorkbenchProbe";
import { ProbeWorkspace } from "@/components/probes/ProbeWorkspace";

export const instant = false;

function AgentToolsGuidance() {
  return (
    <section aria-labelledby="agent-tools-guidance-title" className="space-y-4">
      <div>
        <h2 id="agent-tools-guidance-title" className="text-lg font-semibold">
          How direct tool calls work
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Choose an agent, select one of its registered tools, and edit the JSON starter
          using the required fields and schema. Direct invocation calls that registered
          function with your arguments; it does not ask a model to select or rewrite
          them.
        </p>
      </div>
      <p className="text-sm leading-6 text-slate-600">
        Tools marked <strong>Agent run required</strong> need dependencies or an event
        stream from a live run. Each one links to its owning probe; use that
        probe&apos;s shared Chat panel to exercise the tool. Tool results here are local
        Agent API responses and do not create a model trace.
      </p>
    </section>
  );
}

export default function AgentToolsWorkbenchPage() {
  return (
    <ProbeWorkspace
      probeId="agent-tools"
      serviceDependencies={["agent-api"]}
      guidance={<AgentToolsGuidance />}
    >
      <AgentToolsWorkbenchProbe />
    </ProbeWorkspace>
  );
}
