import { PROBE_CATALOG } from "../../probes/probeCatalog";

export const TRACE_WORKFLOW_ATTRIBUTE = "sandbox.workflow";

export interface TraceWorkflow {
  id: string;
  label: string;
}

export function getTraceWorkflow(id: string): TraceWorkflow | null {
  const probe = PROBE_CATALOG.find((entry) => entry.href === `/probes/${id}`);
  if (probe) return { id, label: probe.title };
  if (id === "mcp-run-agent") return { id, label: "MCP run_agent" };
  return null;
}

export function getProbeWorkflow(referer: string | null): TraceWorkflow | null {
  if (!referer) return null;
  try {
    const pathname = new URL(referer).pathname;
    const probe = PROBE_CATALOG.find((entry) => entry.href === pathname);
    return probe ? getTraceWorkflow(pathname.slice("/probes/".length)) : null;
  } catch {
    return null;
  }
}
