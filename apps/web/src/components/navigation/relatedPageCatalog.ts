import type { RelatedPageLink } from "./RelatedPages";

type RelatedPageKind =
  | "index"
  | "probe"
  | "playground"
  | "reference"
  | "integration"
  | "service";

const RELATED_PAGES: Record<
  RelatedPageKind,
  Record<string, readonly RelatedPageLink[]>
> = {
  index: {
    probes: [
      { href: "/playgrounds", label: "A2UI Preview Lab" },
      { href: "/references", label: "References" },
      { href: "/integrations", label: "Integrations" },
    ],
    playgrounds: [
      { href: "/probes", label: "Explore probes" },
      { href: "/references", label: "References" },
    ],
    references: [
      { href: "/playgrounds", label: "A2UI Preview Lab" },
      { href: "/probes", label: "Explore probes" },
    ],
    integrations: [
      { href: "/probes", label: "Explore probes" },
      { href: "/references", label: "References" },
    ],
  },
  probe: {
    "ag-ui-runtime-boundary": [
      { href: "/references/browser-storage", label: "Browser storage reference" },
      { href: "/references/protocols", label: "Protocol Explorer" },
      { href: "/probes/a2ui-chat-and-preview", label: "Render A2UI from chat" },
    ],
    "human-in-the-loop": [
      { href: "/references/protocols", label: "Protocol Explorer" },
      { href: "/probes/ag-ui-runtime-boundary", label: "AG-UI event flow" },
      { href: "/integrations/agent-api", label: "Agent API workbench" },
    ],
    "frontend-tool-action": [
      { href: "/probes/mcp-tools", label: "Direct MCP tool calls" },
    ],
    "mcp-tools": [
      { href: "/#service-mcp-inspector", label: "MCP Inspector controls" },
      { href: "/service-guides/agent-tools-mcp", label: "Agent Tools MCP guide" },
    ],
    "mcp-apps": [
      { href: "/probes/mcp-tools", label: "Direct MCP tool calls" },
      { href: "/service-guides/agent-tools-mcp", label: "Agent Tools MCP guide" },
    ],
    "a2ui-chat-and-preview": [
      { href: "/probes/ag-ui-runtime-boundary", label: "AG-UI event flow" },
      { href: "/references/protocols", label: "Protocol Explorer" },
      { href: "/playgrounds/a2ui-lab", label: "A2UI Preview Lab" },
    ],
    "a2ui-express-update-adapter": [
      { href: "/probes/a2ui-express-incremental", label: "Targeted follow-up updates" },
      { href: "/references/protocols", label: "Protocol Explorer" },
      { href: "/playgrounds/a2ui-lab", label: "A2UI Preview Lab" },
    ],
    "a2ui-express-incremental": [
      { href: "/probes/a2ui-express-update-adapter", label: "Snapshot adapter flow" },
      { href: "/probes/a2ui-express-page-builder", label: "Build and revise a page" },
      { href: "/references/protocols", label: "Protocol Explorer" },
    ],
    "a2ui-express-page-builder": [
      { href: "/probes/a2ui-express-incremental", label: "Targeted follow-up updates" },
      { href: "/probes/a2ui-express-update-adapter", label: "Snapshot adapter flow" },
      { href: "/playgrounds/a2ui-lab", label: "A2UI Preview Lab" },
    ],
    "a2ui-template-cache": [
      { href: "/references/protocols", label: "Protocol Explorer" },
      { href: "/playgrounds/a2ui-lab", label: "A2UI Preview Lab" },
    ],
    "a2ui-run-replay": [
      { href: "/references/protocols", label: "Protocol Explorer" },
      { href: "/playgrounds/a2ui-lab", label: "A2UI Preview Lab" },
      { href: "/probes/a2ui-chat-and-preview", label: "Render A2UI from chat" },
    ],
    "listing-brief-skill": [
      { href: "/integrations/agent-runtime", label: "Agent runtime workbench" },
      { href: "/probes/subagent-listing-brief", label: "Delegate to a subagent" },
    ],
    "subagent-listing-brief": [
      { href: "/integrations/agent-runtime", label: "Agent runtime workbench" },
      { href: "/probes/listing-brief-skill", label: "Load an agent skill" },
    ],
    "agent-tools": [
      { href: "/service-guides/agent-api", label: "Agent API service guide" },
      { href: "/integrations/agent-api", label: "Agent API diagnostics" },
    ],
  },
  playground: {
    "a2ui-lab": [
      { href: "/references/protocols", label: "Protocol Explorer" },
      { href: "/probes/a2ui-chat-and-preview", label: "Render A2UI from chat" },
    ],
  },
  reference: {
    "browser-storage": [
      { href: "/probes/ag-ui-runtime-boundary", label: "AG-UI event flow" },
    ],
    protocols: [
      { href: "/playgrounds/a2ui-lab", label: "A2UI Preview Lab" },
      { href: "/probes", label: "Explore probes" },
    ],
  },
  integration: {
    "agent-api": [
      { href: "/service-guides/agent-api", label: "Agent API guide" },
      { href: "/probes/a2ui-chat-and-preview", label: "Render A2UI from chat" },
      { href: "/probes/listing-brief-skill", label: "Agent skill workflow" },
    ],
    "agent-runtime": [
      { href: "/probes/listing-brief-skill", label: "Load an agent skill" },
      { href: "/probes/subagent-listing-brief", label: "Delegate to a subagent" },
    ],
    traces: [
      { href: "/", label: "Service dashboard" },
      { href: "/docs/local-observability.md", label: "Local observability guide" },
    ],
  },
  service: {
    "agent-api": [
      { href: "/integrations/agent-api", label: "Agent API workbench" },
      { href: "/probes/a2ui-chat-and-preview", label: "Render A2UI from chat" },
      { href: "/probes/listing-brief-skill", label: "Agent skill workflow" },
    ],
    "agent-tools-mcp": [
      { href: "/probes/mcp-tools", label: "Use MCP tools" },
      { href: "/#service-mcp-inspector", label: "MCP Inspector controls" },
    ],
    "mcp-inspector": [
      { href: "/probes/mcp-tools", label: "Use MCP tools" },
      { href: "/#service-mcp-inspector", label: "MCP Inspector controls" },
    ],
  },
};

export function getRelatedPages(kind: RelatedPageKind, id: string) {
  return RELATED_PAGES[kind][id] ?? [];
}
