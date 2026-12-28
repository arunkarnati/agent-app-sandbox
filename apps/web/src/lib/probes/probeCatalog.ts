import { getProbeSessionId } from "@/lib/agentConfig";

type ProbeDefinition = {
  href: string;
  title: string;
  description: string;
  longDescription?: string;
  category: "services" | "a2ui" | "agent-workflows";
  a2uiCatalog?: boolean;
  keywords: readonly string[];
  sessionProbeIds?: readonly string[];
  contextBoundToolNames?: readonly string[];
};

export const PROBE_CATALOG: readonly ProbeDefinition[] = [
  {
    href: "/probes/frontend-tool-action",
    title: "Use a browser tool",
    description:
      "Ask the agent to change a synthetic status with a tool that runs in the browser tab.",
    category: "agent-workflows",
    keywords: ["browser", "frontend tool", "client tool", "status"],
  },
  {
    href: "/probes/mcp-tools",
    title: "Use MCP tools",
    description:
      "Browse tool schemas, call a tool with edited JSON, and inspect its trace through the Agent API.",
    longDescription:
      "The run_agent walkthrough reads the new Jaeger trace and shows the shared trace ID and parent span link between the MCP tool and Agent API request. Start Jaeger first, and enable OBSERVABILITY_ENABLED in both services before restarting them. The browser request into MCP is outside this trace.",
    category: "services",
    keywords: ["mcp", "tool schema", "direct call", "trace"],
  },
  {
    href: "/probes/mcp-apps",
    title: "Show an MCP app in chat",
    description:
      "Call a synthetic MCP tool and interact with its UI inside the shared chat.",
    longDescription:
      "The MCP tool is registered only for this probe and its UI resource runs in an isolated iframe. The app loads the pinned MCP Apps bridge from esm.sh, so the browser needs network access; the Agent API uses its configured model while the MCP tool and sample data stay local.",
    category: "services",
    keywords: ["mcp", "app", "iframe", "chat ui"],
  },
  {
    href: "/probes/ag-ui-runtime-boundary",
    title: "Trace AG-UI through Runtime",
    description:
      "Compare the upstream stream with the events delivered to the browser through CopilotKit Runtime.",
    longDescription:
      "Requires the Agent API and a configured GOOGLE_API_KEY. Upstream captures stay in web-process memory; the browser copy is scoped to this tab and clears when the tab closes.",
    category: "services",
    keywords: ["ag-ui", "runtime", "stream", "events", "trace"],
  },
  {
    href: "/probes/direct-ag-ui-backend",
    sessionProbeIds: ["direct-ag-ui-backend"],
    title: "Connect to an AG-UI backend",
    a2uiCatalog: true,
    description:
      "Send an AG-UI run to a compatible backend and inspect its A2UI activities and rendered response.",
    category: "services",
    keywords: ["ag-ui", "backend", "a2ui", "endpoint"],
  },
  {
    href: "/probes/document-extraction",
    title: "Extract fields from a PDF",
    description:
      "Upload a synthetic PDF and inspect extracted fields, page quotes, and known sample values.",
    category: "agent-workflows",
    keywords: ["pdf", "file upload", "document", "extract", "receipt"],
  },
  {
    href: "/probes/human-in-the-loop",
    contextBoundToolNames: ["propose_demo_status_change"],
    title: "Human-in-the-loop approval",
    description:
      "Pause a tool call for review, approve or reject it, and inspect the decision and follow-up events.",
    category: "agent-workflows",
    keywords: ["human in the loop", "approval", "reject", "tool call"],
  },
  {
    href: "/probes/a2ui-chat-and-preview",
    title: "Render A2UI from chat",
    contextBoundToolNames: ["render_express_surface"],
    sessionProbeIds: ["a2ui-custom-catalog"],
    description:
      "Ask the agent to create an A2UI v1.0 surface, then inspect the chat render and event trace.",
    category: "a2ui",
    keywords: ["a2ui", "chat", "catalog", "render", "events"],
  },
  {
    href: "/probes/a2ui-express-update-adapter",
    title: "Convert an A2UI Express snapshot",
    contextBoundToolNames: ["render_express_update_adapter"],
    description:
      "Convert one complete Express snapshot to A2UI operations and inspect the validation result.",
    category: "a2ui",
    keywords: ["express", "snapshot", "adapter", "compile"],
  },
  {
    href: "/probes/a2ui-express-incremental",
    title: "Apply targeted A2UI updates",
    contextBoundToolNames: ["render_incremental_express_surface"],
    description:
      "Ask for focused edits to an Express surface and inspect the cumulative A2UI updates.",
    category: "a2ui",
    keywords: ["express", "follow-up", "incremental", "section", "update"],
  },
  {
    href: "/probes/a2ui-express-page-builder",
    title: "Build and revise an A2UI page",
    contextBoundToolNames: ["build_express_page", "render_express_page_update"],
    description:
      "Create a page scaffold, update its sections, and revise it with targeted Express edits.",
    category: "a2ui",
    keywords: ["express", "page builder", "scaffold", "edit", "revise"],
  },
  {
    href: "/probes/a2ui-macros",
    title: "Expand A2UI macros",
    contextBoundToolNames: ["render_a2ui_macro"],
    description:
      "Create a typed A2UI macro and inspect its expansion into catalog components before rendering.",
    longDescription:
      "The server passes the typed macro call to MacroExpander, resolves its synthetic record, and replaces the call with ordinary A2UI components. The browser receives and renders only the expanded components.",
    category: "a2ui",
    keywords: ["macro", "expand", "catalog", "server"],
  },
  {
    href: "/probes/a2ui-template-cache",
    title: "A2UI template cache",
    contextBoundToolNames: ["render_cached_template", "render_authored_template"],
    description:
      "Compare the Agent API process cache with saved A2UI structure, and render both with fresh data.",
    category: "a2ui",
    keywords: ["template", "cache", "hydrate", "save", "edit", "add", "reuse"],
  },
  {
    href: "/probes/a2ui-run-replay",
    title: "Replay a thread",
    description:
      "Capture, import, or replay a thread with its A2UI updates. Replay is read-only; capture requires the Agent API.",
    longDescription:
      "This is sandbox evidence for synthetic fixtures and browser-local recordings; it does not establish production renderer compatibility. Replay uses a separate read-only view and does not change or append to the active chat thread.",
    category: "a2ui",
    keywords: ["replay", "thread", "recording", "capture", "import", "a2ui"],
  },
  {
    href: "/probes/listing-brief-skill",
    title: "Load an agent skill",
    description:
      "Load reusable instructions on demand and inspect how they guide the agent's synthetic tool calls.",
    category: "agent-workflows",
    keywords: ["skill", "instructions", "listing"],
  },
  {
    href: "/probes/subagent-listing-brief",
    title: "Delegate to a subagent",
    contextBoundToolNames: ["delegate_listing_research"],
    description:
      "Ask a parent agent to delegate synthetic work, then inspect the child run and its result.",
    category: "agent-workflows",
    keywords: ["delegate", "subagent", "child agent", "trace"],
  },
  {
    href: "/probes/agent-evaluation-lab",
    title: "Evaluate agent workflows",
    description:
      "Run synthetic cases and compare tool and trace evidence against their criteria.",
    longDescription:
      "Cases cover direct tool use, skill-guided work, and subagent delegation. Each run uses a fresh chat and the configured live model. Deterministic checks report observable behavior; response quality remains a human review. Comparisons live only in this page session.",
    category: "agent-workflows",
    keywords: ["evaluation", "compare", "cases", "criteria"],
  },
  {
    href: "/probes/agent-tools",
    title: "Inspect Agent API tools",
    description:
      "Browse registered tool schemas and call eligible tools with editable JSON arguments.",
    category: "agent-workflows",
    keywords: ["agent api", "tools", "schema", "direct call", "json"],
  },
] as const;

export const PROBE_DIRECTORY_DESCRIPTION =
  "Find a focused agent, protocol, or service workflow by the task you want to try. Each probe has its own chat session and shared inspector.";

export function getProbeDefinitionForId(probeId: string) {
  return PROBE_CATALOG.find(
    (definition) =>
      definition.href === `/probes/${probeId}` ||
      definition.sessionProbeIds?.includes(probeId),
  );
}

export function getProbeDefinitionForAgentId(agentId: string) {
  return PROBE_CATALOG.find((probe) => {
    const probeId = probe.href.slice("/probes/".length);
    return [probeId, ...(probe.sessionProbeIds ?? [])].some(
      (sessionProbeId) => getProbeSessionId(sessionProbeId) === agentId,
    );
  });
}

export function getProbeDefinitionForContextBoundTool(toolName: string) {
  return PROBE_CATALOG.find((probe) => probe.contextBoundToolNames?.includes(toolName));
}
